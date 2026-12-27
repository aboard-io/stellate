// THE JOB HELD BACK, till the song view was as the other rehearsals had made it: a song with a filter that opens in each verse gets its
// club version, with a longer way in, the last chorus twice and drums that fade, and then it is cut down again.
// node tools/compose/club.cjs    VERBOSE=1 WIDE=390
'use strict';
const { missing, rehearse } = require('./song-jobs.cjs'), { again, given, long, move, partMenu } = require('./arrange.cjs');
const { closer, dots, near, point } = require('./automation.cjs');
const SONG = [['INTRO', 8, 'DK'], ['VERSE', 8, 'DBK'], ['CHORUS', 8, 'DBKL'], ['VERSE', 8, 'DBK'], ['CHORUS', 8, 'DBKL'], ['OUTRO', 8, 'DBK']];
const lineOf = (d, t, param) => (d.song().automation || []).find(l => l.target.track === t && l.target.param === param);
/** the filter as it ought to be: shut in the intro, opening in each verse, open in all else. [bar, value] at the edges of each part */
function filter(d) {
  let bar = 0;
  return d.song().sections.flatMap((q, k) => {
    const name = d.page.secName(k).toUpperCase().split(' ')[0], a = bar, [x, y] = name === 'INTRO' ? [0.2, 0.2] : name === 'VERSE' ? [0.2, 0.8] : [0.8, 0.8];
    bar += q.bars; return [[a + 0.25, x], [bar - 0.25, y]];
  });
}
/** what does not stand where it should is put there by hand */
function mend(d, id, want) {
  const l = () => d.song().automation.find(q => q.id === id);
  if (!near(l(), Object.fromEntries(want)).length) return;
  closer(d, id, want[0][0]);
  for (const [bar, v] of want) if (near(l(), { [bar]: v }).length) point(d, id, bar, v);
  for (const [bar, v] of want) if (near(l(), { [bar]: v }).length) point(d, id, bar, v); // (a new point moves the slope beside it)
}
const checked = (d, want, more = []) => [...missing(d, want), ...near(lineOf(d, 2, 'cutoff'), Object.fromEntries(filter(d))).map(q => 'the filter: ' + q), ...more];
/** the drums stand, and fade over the outro */
const fade = d => { const end = d.song().sections.reduce((n, q) => n + q.bars, 0), a = end - d.song().sections.at(-1).bars; return { [a - 4]: 0.8, [(a + end) / 2]: 0.4, [end - 0.25]: 0.02 }; };
const faded = d => near(lineOf(d, 0, 'level'), fade(d)).map(q => 'the drums: ' + q);
function out(d, k) { partMenu(d, k); d.row('app-delete'); }
const club = d => {
  given(d, SONG);
  const points = [[0, 0.2], [8, 0.2], [16, 0.8], [23.75, 0.8], [24, 0.2], [32, 0.8], [48, 0.8]].map(([bar, val]) => ({ bar, val, curve: 'linear' }));
  d.C.exec('auto.add', { track: 2, param: 'cutoff', label: 'Cutoff', points }); d.C.exec('auto.show', { on: 1 }); d.pause(); d.redraw(); d.hand.clear();
  const id = lineOf(d, 2, 'cutoff').id, now = SONG.map(q => [...q]);
  return [
    ['', () => {
      long(d, 0, 16); again(d, 4, 5); mend(d, id, filter(d));
      now[0][1] = 16; now.splice(5, 0, [...now[4]]);
      return checked(d, now);
    }],
    ['the drums fade', () => {
      if (d.has('tr0.lanes')) d.press('tr0.lanes'); else { d.rest('tr0'); d.row('daw-change-over-the-song'); }
      d.pick('Level'); const l = lineOf(d, 0, 'level').id, end = 64;
      point(d, l, end - 8, 0.8); point(d, l, end, 0);
      for (const bar of [0]) if (dots(d, l).some(p => p.bar === bar)) point(d, l, bar, 0.8);
      return checked(d, now, faded(d));
    }],
    // too long: the first chorus goes, and the second verse comes last but one, before one more chorus
    ['the mind changed', () => {
      out(d, 2); now.splice(2, 1); // (intro, verse, verse, chorus, chorus, outro)
      move(d, 2, 3); now.splice(3, 0, ...now.splice(2, 1)); // (intro, verse, chorus, verse, chorus, outro)
      mend(d, id, filter(d));
      const l = lineOf(d, 0, 'level').id, end = 56;
      mend(d, l, [[end - 8, 0.8], [end - 0.25, 0.02]]);
      return checked(d, now, faded(d));
    }],
  ];
};
if (require.main === module) rehearse([['a club version', club]], __filename).then(() => process.exit(0));
