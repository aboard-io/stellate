// AUTOMATION, REHEARSED: a filter opens over the eight bars of a verse, then it is drawn again as something else, then the second
// verse has it too. The hand goes the shortest way that the page has. node tools/compose/automation.cjs    VERBOSE=1 WIDE=390
'use strict';
const { rehearse } = require('./song-jobs.cjs'), { given, move } = require('./arrange.cjs');
const SONG = [['INTRO', 8, 'DK'], ['VERSE', 8, 'DBK'], ['CHORUS', 8, 'DBKL'], ['VERSE', 8, 'DBK'], ['CHORUS', 8, 'DBKL']], T = 2;
const lineOf = (d, param = 'cutoff') => (d.song().automation || []).find(l => l.target.track === T && l.target.param === param);
/** the page's own reading of a line (loaded once there is a window for it) */
const at = (l, bar) => { if (!window.S88Automation) require('../../ui/song-automation.js'); return window.S88Automation.eval(l, bar); };
/** the line's values at these bars, as they were wanted: within a tenth */
const near = (l, want) => (l ? Object.entries(want).flatMap(([bar, v]) => { const x = at(l, +bar); return Math.abs(x - v) > 0.1 ? [`at bar ${+bar + 1} it is ${x.toFixed(2)}, not ${v}`] : []; }) : ['there is no line']);
/** the lane of the track is opened with a line for the filter */
function lane(d) {
  if (d.has(`tr${T}.lanes`)) d.press(`tr${T}.lanes`);
  else { d.rest(`tr${T}`); d.row('daw-change-over-the-song'); }
  d.pick('Cutoff');
  return lineOf(d)?.id;
}
const dots = (d, id) => d.laneRows().find(q => q.id === id)?.el.at.points() || [];
/** a point is put down, or the one that stands at that bar goes there */
function point(d, id, bar, val) {
  const old = dots(d, id).find(p => Math.abs(p.bar - bar) < 0.01), to = { lane: id, bar, val };
  if (!old) return d.at(to);
  if (Math.abs(old.val - val) > 0.06) d.drag({ lane: id, bar: old.bar, val: old.val }, to);
}
/** on a phone the bars are too narrow for half a bar, until two fingers make them wider */
const closer = (d, id, bar) => { if (d.U.ppb < 18) { const p = { lane: id, bar, val: 0.5 }; d.hand.reach('song', p); d.hand.pinch('song', 3, p); d.pause(); } };
const open = d => {
  given(d, SONG);
  let id;
  const VERSE = [8, 16], AGAIN = [24, 32], up = { 9: 0.24, 10: 0.33, 12: 0.5, 14: 0.68, 15.9: 0.84 }, bumps = [[8, 0.15], [9.5, 0.6], [11, 0.2], [12.5, 0.7], [14, 0.3], [16, 0.9]];
  return [
    // it opens evenly, from almost shut to almost open, and stays open
    ['', () => {
      id = lane(d);
      if (!id) return ['there is no line'];
      point(d, id, VERSE[0], 0.15); point(d, id, VERSE[1], 0.85);
      // (a line that had points at its ends already has them to be put right)
      for (const [bar, v] of [[0, 0.15], [40, 0.85]]) if (dots(d, id).some(p => p.bar === bar)) point(d, id, bar, v);
      return near(lineOf(d), { 1: 0.15, 7: 0.15, ...up, 17: 0.85, 39: 0.85 });
    }],
    // no: it opens and shuts twice, and then it opens all the way
    ['the mind changed', () => {
      closer(d, id, 12);
      for (const [bar, v] of bumps) point(d, id, bar, v);
      return near(lineOf(d), { 1: 0.15, ...Object.fromEntries(bumps), 17: 0.85, 39: 0.85 });
    }],
    // the second verse has the same
    ['the second verse too', () => {
      const by = AGAIN[0] - VERSE[0];
      // (the menu of the line, if it has a word for it: what is said there is of the part that is chosen)
      if (d.U.k !== 1) { d.rule({ part: 1 }); }
      d.press('lane.' + id);
      const all = d.items().find(q => /the same in each/i.test(q));
      if (all) { d.pick(all); return near(lineOf(d), { ...Object.fromEntries(bumps), 23: 0.85, ...Object.fromEntries(bumps.map(([b, v]) => [b + by, v])), 39: 0.85 }); }
      d.shut();
      point(d, id, AGAIN[0] - 0.25, 0.85);
      for (const [bar, v] of bumps) point(d, id, bar + by, v);
      return near(lineOf(d), { ...Object.fromEntries(bumps), 17: 0.85, 23: 0.85, ...Object.fromEntries(bumps.map(([b, v]) => [b + by, v])), 39: 0.85 });
    }],
    // the first verse opens the song, and what the filter does in it goes along
    ['the verse goes first', () => {
      move(d, 1, 0);
      const l = lineOf(d), in1 = Object.fromEntries(bumps.slice(0, -1).map(([b, v]) => [b - 8, v]));
      return near(l, { ...in1, 9: 0.15, 15: 0.15, 17: 0.85, 23: 0.85, ...Object.fromEntries(bumps.map(([b, v]) => [b + 16, v])) });
    }],
  ];
};
module.exports = { SONG, T, closer, dots, lane, lineOf, near, point };
if (require.main === module) rehearse([['a filter opened', open]], __filename).then(() => process.exit(0));
