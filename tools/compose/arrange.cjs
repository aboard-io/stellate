// ARRANGING, REHEARSED: an eight-bar loop is made a whole song, the chorus is moved, a drop is made, and each time the mind is changed.
// The hand goes the shortest way that the page has. node tools/compose/arrange.cjs    VERBOSE=1 JOB=drop WIDE=390
'use strict';
const { missing, parts, rehearse } = require('./song-jobs.cjs');
/** the menu of a part: a right click, or a finger that rests on it */
function partMenu(d, k) { d.hand.reach('ruler', { part: k }); d.hand.rest('ruler', { part: k }); d.pause(); }
const inMenu = (d, k, words) => { partMenu(d, k); return d.pick(words); };
/** a name that a part's menu has, or one that is typed */
function name(d, k, text) {
  partMenu(d, k);
  if (d.items().includes(text)) return d.pick(text);
  d.pick('Rename'); d.type(text);
}
/** the clips of these tracks in a part go: chosen together, and Delete. A finger takes them one at a time from their menus */
function without(d, k, tracks) {
  const bar = window.S88Edits.sectionStart(d.song(), k);
  if (!d.phone) { tracks.forEach((t, i) => d.at({ t, bar, on: 30 }, i ? { shift: true } : undefined)); d.key('delete'); return; }
  for (const t of tracks) { d.rest('song', { t, bar, on: 14 }); d.pick('Remove'); }
}
/** as long as that: a length in the menu, or its end dragged */
function long(d, k, bars) {
  partMenu(d, k);
  const words = bars === 1 ? '1 bar' : bars + ' bars';
  if (d.items().includes(words)) return d.pick(words);
  d.key('escape');
  const at = window.S88Edits.sectionStart(d.song(), k), q = d.song().sections[k];
  return d.rule({ part: k, end: true }, { bar: at + bars, parts: true }), q;
}
const startOf = (d, k) => window.S88Edits.sectionStart(d.song(), k);
/** the part at K is dragged to place TO. A finger takes hold of the part that is chosen */
function move(d, k, to, keys) {
  const bar = startOf(d, keys?.alt || to < k ? to : to + 1);
  // (what is further off than the screen is wide is brought nearer first, by two fingers)
  if (Math.abs(bar - startOf(d, k)) * d.U.ppb > d.wide - 20) { d.hand.pinch('song', 0.4, { t: 0, bar: d.U.from + 5 }); d.pause(); }
  if (d.phone && d.U.k !== k) d.rule({ part: k });
  return d.rule({ part: k }, { bar, parts: true }, keys);
}
/** the part at K once more, at place TO: with Alt; or by its menu, and then dragged */
function again(d, k, to) {
  if (!d.phone) return move(d, k, to, { alt: true });
  inMenu(d, k, 'Repeat it');
  if (to !== k + 1) move(d, k + 1, to);
}
const SONG = [['INTRO', 8, 'DK'], ['VERSE', 8, 'DBK'], ['CHORUS', 8, 'DBKL'], ['VERSE', 8, 'DBK'], ['CHORUS', 8, 'DBKL'], ['OUTRO', 4, 'K']];
function song(d) {
  d.press('addsec'); d.press('addsec');
  name(d, 0, 'Intro'); name(d, 1, 'Verse'); name(d, 2, 'Chorus');
  without(d, 0, [1, 3]); without(d, 1, [3]);
  again(d, 1, 3);
  again(d, 2, 4);
  d.press('addsec');
  name(d, 5, 'Outro'); without(d, 5, [0, 1, 3]); long(d, 5, 4);
}
const whole = d => [
  ['', () => { song(d); return missing(d, SONG); }],
  // the intro is too long, and the second verse begins without its drums
  ['the mind changed', () => {
    long(d, 0, 4);
    const at = window.S88Edits.sectionStart(d.song(), 3);
    d.drag({ t: 0, bar: at, end: 'from' }, { t: 0, bar: at + 4, on: 0 });
    return missing(d, SONG.map((q, i) => (i === 0 ? ['INTRO', 4, 'DK'] : i === 3 ? ['VERSE', 8, 'BK4 DBK4'] : q)));
  }],
];
/** a song that is there already @param {[string, number, string][]} l */
function given(d, l) {
  const { E } = require('./song-jobs.cjs'), s = d.M.song, tracks = 'DBKL', ids = {};
  const next = window.S88Ops.clone(s);
  next.tracks.forEach(tr => { tr.patterns = tr.patterns.slice(0, 1); });
  next.scenes = []; next.sections = [];
  for (const [n, bars, plays] of l) {
    if (!ids[n]) { ids[n] = 's' + (next.scenes.length + 1); next.scenes.push({ ...s.scenes[0], id: ids[n], name: n, pats: [...tracks].map(c => (plays.includes(c) ? 0 : -1)) }); }
    next.sections.push({ scene: ids[n], bars });
  }
  d.C.exec('song.load', { song: next, fresh: true });
  Object.assign(d.U, { k: 0, mark: null, from: 0, zoom: 1 });
  d.pause(); d.redraw(); d.hand.clear();
  void E;
}
const STOOD = [['INTRO', 4, 'DK'], ['VERSE', 8, 'DBK'], ['CHORUS', 8, 'DBKL'], ['VERSE', 8, 'DBK'], ['BRIDGE', 8, 'K'], ['OUTRO', 4, 'K']];
const chorus = d => {
  given(d, STOOD);
  const order = l => l.map(i => STOOD[i]);
  return [
    // it comes first; no, after the second verse
    ['', () => { move(d, 2, 0); return missing(d, order([2, 0, 1, 3, 4, 5])); }],
    ['the mind changed', () => { move(d, 0, 3); return missing(d, order([0, 1, 3, 2, 4, 5])); }],
    // and it comes again before the outro
    ['once more at the end', () => { again(d, 3, 5); return missing(d, order([0, 1, 3, 2, 4, 2, 5])); }],
  ];
};
const TWO = [['VERSE', 8, 'DBK'], ['CHORUS', 8, 'DBKL']];
/** the clip of a track in part K ends so many bars before the part does */
function short(d, k, t, by) {
  const end = window.S88Edits.sectionStart(d.song(), k + 1);
  d.drag({ t, bar: end - 1, end: 'to' }, { t, bar: end - by, on: 0 });
}
const drop = d => {
  given(d, TWO);
  return [
    // the last two bars before the chorus: drums and bass out, and a build that leads into it
    ['', () => {
      short(d, 0, 0, 2); short(d, 0, 1, 2);
      inMenu(d, 0, 'Transition'); d.pick('Build'); d.shut();
      return missing(d, [['VERSE', 8, 'DBK6 K2', 'BUILD'], TWO[1]]);
    }],
    // too long: one bar, and all of it silent
    ['the mind changed', () => {
      const back = t => { const c = d.clip({ t, bar: 5 }); d.drag({ t, bar: c.to - 0.5, end: 'to' }, { t, bar: 7, on: 0 }); };
      back(0); back(1); short(d, 0, 2, 1);
      return missing(d, [['VERSE', 8, 'DBK7 -1', 'BUILD'], TWO[1]]);
    }],
  ];
};
module.exports = { again, given, long, inMenu, move, name, partMenu, without };
if (require.main === module) rehearse([['a loop made a song', whole], ['the chorus moved', chorus], ['a drop', drop]], __filename).then(() => process.exit(0));
void parts;
