// STELLATE 88 system software: CHORD HELP (docs/THEORY-PLAN.md, section 4), for whoever chooses a chord: what this one does where
// it stands, what often comes after it, and the example on the theory shelf where that can be heard. It reads the chord, its
// neighbours and the key, and names the practice it speaks of ("in a blues", "in a major key"): never a rule of music as such.
//   S88ChordHelp.say(song, bar)        the chord sounding in that bar of the song, counted from 0
//   S88ChordHelp.say(song, { p, i })   chord I of the song's chord sequence P
//   S88ChordHelp.say(song, { p, i, turns: false })  the same, where the sequence does not go round: its last chord leads nowhere
//   gives { does, a, next, thing }     does: a message (chord-help-... in ui/locales) and a, its words; next: chords as a song holds
//                                      them, best first; thing: an id of ui/spl/theory, or ''. Null where there is no chord
// Pure: no engine, no drawing, and the song is only read. Defines window.S88ChordHelp.
(function (root) {
'use strict';
const mod = (/** @type {number} */ n) => ((n % 12) + 12) % 12, MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'], NOTE = /** @type {Record<string, number>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
const DOMINANT = ['7', '9', '11', '13'], SMALL = ['MIN', 'M7', 'M6', 'MIN9'], DIM = ['DIM', 'M7B5', 'DIM7'];
/** the seven steps a numeral of this song counts: its scale's, or the major ones @param {any} song */
const steps = song => { const all = /** @type {any} */ (root).S88 && /** @type {any} */ (root).S88.SCALES, l = all && all[String(song.scale || 'MAJOR')]; return l && l.length === 7 ? l : !all && /MINOR/.test(String(song.scale)) ? MINOR : MAJOR; };
/** a song's chord as semitones over home, and its colour @param {any} song @param {any} ch @returns {{ r: number, q: string } | null} */
const read = (song, ch) => {
  if (!ch) return null; const key = song.key || 0; let r = 0, small = false;
  if (ch.deg) { const m = /^([b#]*)([ivIV]+)/.exec(ch.deg); if (!m) return null; const d = ROMAN.indexOf(m[2].toUpperCase()); if (d < 0) return null; r = steps(song)[d]; for (const c of m[1]) r += c === '#' ? 1 : -1; small = m[2] === m[2].toLowerCase(); }
  else { const n = String(ch.root || ''), base = NOTE[(n[0] || '').toUpperCase()]; if (base == null) return null; r = base - key; for (const c of n.slice(1)) r += c === '#' ? 1 : c === 'b' ? -1 : 0; }
  return { r: mod(r + (ch.tr || 0)), q: String(ch.q || (small ? 'MIN' : 'MAJ')) };
};
/** so many semitones over home, as this song writes a chord @param {any} song @param {number} r @param {string} q @param {number} beats */
const chord = (song, r, q, beats) => { const sc = steps(song), small = SMALL.includes(q) || DIM.includes(q); let d = sc.indexOf(r), acc = ''; if (d < 0) { d = sc.indexOf(mod(r + 1)); acc = 'b'; } if (d < 0) { d = sc.indexOf(mod(r - 1)); acc = '#'; } const n = ROMAN[Math.max(0, d)]; return { deg: acc + (small ? n.toLowerCase() : n), q, inv: 0, beats }; };
/** the chord sequence and the chord in it that sound in a bar @param {any} song @param {number} bar */
const find = (song, bar) => {
  let at = bar; const secs = song.sections || [], progs = song.progs || []; let sec = secs.find((/** @type {any} */ s) => { if (at < (s.bars || 0)) return true; at -= s.bars || 0; return false; }); if (!sec) { if (secs.length) return null; sec = {}; at = bar; }
  const scene = (song.scenes || []).find((/** @type {any} */ s) => s.id === sec.scene) || {}, p = Math.max(0, progs.findIndex((/** @type {any} */ x) => x.id === scene.prog)), l = (progs[p] || { chords: [] }).chords, all = l.reduce((/** @type {number} */ a, /** @type {any} */ c) => a + (c.beats || 4), 0); if (!all) return null;
  let beat = (at * 4) % all, i = 0; while (i < l.length - 1 && beat >= (l[i].beats || 4)) { beat -= l[i].beats || 4; ++i; } return { p, i };
};
const UP = [['V7', 7, '7'], ['V', 7, 'MAJ'], ['IV', 5, 'MAJ']];
/** whether every note of a chord is one of the song's scale @param {any} song @param {{ r: number, q: string }} c */
const within = (song, c) => { const api = /** @type {any} */ (root).S88, tones = api && api.CHORD_TONES && api.CHORD_TONES[c.q], all = api && api.SCALES && api.SCALES[String(song.scale || 'MAJOR')]; return !!tones && !!all && tones.every((/** @type {number} */ t) => all.includes(mod(c.r + t))); };
/** @param {any} song @param {number | { p: number, i: number, turns?: boolean }} where */
const say = (song, where) => {
  const at = typeof where === 'number' ? find(song, where) : where, turns = typeof where === 'number' || where.turns !== false, l = at && song.progs && song.progs[at.p] ? song.progs[at.p].chords : null; if (!at || !l || !l[at.i]) return null;
  const c = read(song, l[at.i]); if (!c) return null; const n = l.length, all = l.map((/** @type {any} */ x) => read(song, x)), before = n > 1 && (turns || at.i > 0) ? all[(at.i + n - 1) % n] : null, after = n > 1 && (turns || at.i < n - 1) ? all[(at.i + 1) % n] : null, beats = l[at.i].beats || 4;
  const seven = DOMINANT.includes(c.q), small = SMALL.includes(c.q), dim = DIM.includes(c.q), big = !small && !dim, r = c.r;
  // (the key is minor when its third step is low, unless home itself is heard with a high one)
  const homes = all.filter((/** @type {any} */ x) => x && x.r === 0), minor = homes.length ? homes.filter((/** @type {any} */ x) => SMALL.includes(x.q)).length * 2 > homes.length : steps(song)[2] === 3, KEY = minor ? 'minor' : 'major';
  const blues = all.some((/** @type {any} */ x) => x && x.r === 0 && DOMINANT.includes(x.q)) && all.some((/** @type {any} */ x) => x && x.r === 5 && DOMINANT.includes(x.q)), home = minor ? [0, 'MIN'] : [0, 'MAJ'];
  const next = (/** @type {any[][]} */ list) => list.map(([x, q]) => chord(song, mod(x), q, beats)), out = (/** @type {string} */ id, /** @type {any[][]} */ to, thing = '', a = {}) => ({ does: 'chord-help-' + id, a, next: next(to), thing });
  const E = 'harmony/everywhere/', S = 'harmony/united-states/', step = (/** @type {any} */ x, /** @type {any} */ y) => x && y ? Math.min(mod(y.r - x.r), mod(x.r - y.r)) : 0, moved = (/** @type {any} */ x, /** @type {any} */ y) => !!x && !!y && x.q === y.q && step(x, y) > 0 && step(x, y) <= 2;
  if (n > 1 && all.every((/** @type {any} */ x) => x && x.r === r && x.q === c.q)) return out('stays', [[r + 2, c.q], [r + 1, c.q], [r - 2, big ? 'MAJ' : c.q]], S + 'one-chord-vamp');
  if (blues && seven && r === 0) return out('blues-home', [[5, '7'], [7, '7']], S + 'twelve-bar-blues'); if (blues && seven && r === 5) return out('blues-four', [[0, '7'], [7, '7']], S + 'twelve-bar-blues'); if (blues && r === 7) return out('blues-five', [[5, '7'], [0, '7']], S + 'twelve-bar-blues');
  if (moved(before, c) && moved(c, after) && (c.q !== 'MIN' || r !== 2) && (seven || c.q === '5' || c.q === 'MAJ7' || !MAJOR.includes(r) || (big && r === 2))) return c.q === '5' ? out('slides-hand', [[r + 3, '5'], [r - 2, '5'], [0, '5']], S + 'power-chords') : out('slides', [[r + 2, c.q], [r - 2, c.q], [r - 1, c.q]], c.q === '9' ? 'harmony/france/sliding-ninths' : 'harmony/france/sliding-chords');
  if (r === 0 && !dim) { if (seven) return out('to-four', [[5, 'MAJ'], [5, '7'], [7, '7']], S + 'twelve-bar-blues');
    if (before && before.r === 5 && n > 2) return out('home-softly', minor ? [[8, 'MAJ'], [5, 'MIN'], [7, '7']] : [[7, 'MAJ'], [9, 'MIN'], [5, 'MAJ']], E + 'three-chords'); return out('home-' + KEY, minor ? [[5, 'MIN'], [10, 'MAJ'], [7, '7']] : [[5, 'MAJ'], [7, 'MAJ'], [9, 'MIN']], E + (minor ? 'minor-home' : 'home-and-away')); }
  if (r === 7 && big) return after && (after.r === 9 && !minor || after.r === 8 && minor) ? out('not-home', minor ? [[8, 'MAJ'], [5, 'MIN']] : [[9, 'MIN'], [5, 'MAJ']], E + 'home-and-away')
    : minor ? out('leading', [[0, 'MIN'], [8, 'MAJ']], E + 'leading-note') : before && before.r === 2 && SMALL.includes(before.q) ? out('five-of-three', [[0, 'MAJ7'], [9, 'M7'], [4, 'M7']], S + 'two-five-one') : out('pulls', [home, [9, 'MIN'], [5, 'MAJ']], E + 'home-and-away');
  if (r === 7 && small && minor) return out('five-soft', [[0, 'MIN'], [8, 'MAJ'], [5, 'MIN']], E + 'minor-home');
  if (r === 5 && big && !minor) return after && after.r === 0 ? out('amen', [home, [7, 'MAJ']], E + 'three-chords') : out('away', UP.slice(0, 2).map(x => x.slice(1)).concat([home, [2, 'MIN']]), E + 'three-chords');
  if (r === 5 && small && !minor) return out('borrowed-four', [home, [7, '7']], E + 'borrowed-fourth'); if (r === 5) return minor && big ? out('bright-four', [[0, 'MIN'], [7, 'MIN']], S + 'one-chord-vamp') : out('four-minor', [[7, '7'], [0, 'MIN'], [10, 'MAJ']], E + 'minor-home');
  if (r === 2 && small && !(minor && within(song, c))) return after && after.r === 7 ? out('two', [[7, '7'], [1, '7']], S + 'two-five-one') : out('prepares', [[7, '7'], [5, 'MAJ'], [1, '7']], S + 'two-five-one');
  if (r === 2 && dim) return out('two-minor', [[7, '7'], [1, '7']], S + 'two-five-one-minor'); if (r === 1 && seven) return out('flat-two', minor ? [[0, 'MIN']] : [[0, 'MAJ7'], [0, 'MAJ']], S + 'flat-two');
  if (r === 11 && dim) return out('for-five', [home, [7, '7']], E + 'leading-note');
  if (seven) return r === 10 ? out('back-door', [home, [3, 'MAJ']], E + 'borrowed-fourth') : r === 2 && after && after.r === 2 ? out('bright-two', [[2, 'M7'], [7, '7']], 'harmony/brazil/bossa-nova') : out('leans', [[r + 5, minor && mod(r + 5) === 5 ? 'MIN' : 'MAJ'], [r + 5, '7'], [r + 5, 'M7']], E + 'chain-of-sevenths');
  if (!minor && small && r === 9) return before && before.r === 7 ? out('sidestep', [[5, 'MAJ'], [2, 'MIN']], E + 'four-chords') : out('six', [[5, 'MAJ'], [2, 'MIN'], [7, 'MAJ']], E + 'four-chords'); if (!minor && small && r === 4) return out('three', [[9, 'MIN'], [5, 'MAJ']], E + 'chain-of-sevenths');
  // the chords only one mode has as its own: nothing is borrowed there
  const own = within(song, c);
  if (own && big && r === 10 && !minor) return out('seven-below', [home, [5, 'MAJ']], E + 'borrowed-climb'); if (own && big && r === 1) return out('two-above', [home, [10, 'MIN']], E + 'minor-home'); if (own && big && r === 2) return out('two-bright', [home, [7, 'MAJ']], E + 'home-and-away');
  if (!own && !minor && big && [3, 8, 10].includes(r)) return out('borrowed', r === 10 ? [home, [5, 'MAJ']] : r === 8 ? [[10, 'MAJ'], [7, '7'], home] : [[8, 'MAJ'], [5, 'MAJ']], E + 'borrowed-climb');
  if (minor && big && r === 10) return out('whole-step', [[0, 'MIN'], [3, 'MAJ'], [8, 'MAJ']], E + 'minor-home'); if (minor && big && r === 8) return out('six-minor', [[10, 'MAJ'], [7, '7'], [5, 'MIN']], E + 'minor-home'); if (minor && big && r === 3) return out('relative', [[8, 'MAJ'], [10, 'MAJ'], [5, 'MIN']], E + 'minor-home');
  if (own) return out('inside', [home, [5, big ? 'MAJ' : 'MIN']], E + 'home-and-away');
  return out('outside', [[r - 1, big ? 'MAJ' : 'MIN'], home], E + 'borrowed-climb');
};
root.S88ChordHelp = { say, find };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88ChordHelp;
})(typeof window !== 'undefined' ? window : globalThis);
