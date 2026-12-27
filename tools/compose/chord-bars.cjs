// THE CHANGES OF CHORD ON THEIR BARS, by hand. Four chords are put in; the second becomes half as long, the third is split, a line goes to
// a third of a beat, one is taken out by its edge: and after each of them the rest are where they were. In 4/4 and in 3/4.
//   node tools/compose/chord-bars.cjs
'use strict';
const assert = require('node:assert/strict'), { chordDesk } = require('./chord-desk.cjs'), w = s => process.stdout.write(s + '\n');
(async () => {
  const d = await chordDesk(), { C, H, M, F, hand } = d;
  for (const [num, den] of [[4, 4], [3, 4]]) {
    await C.exec('song.meter', { num, den }, { confirmed: true }); d.snap('auto'); hand.clear();
    const B = num * 4 / den, l = () => d.c().list, at = () => H.starts(l()), same = (a, b) => assert.deepEqual(a.map(x => +x.toFixed(4)), b.map(x => +x.toFixed(4)));
    const tell = s => w('  ' + s.padEnd(30) + H.write(l(), M.song, { bar: B }));
    w(num + '/' + den);
    await d.typed('C'); ['VI', 'IV', 'V'].forEach((deg, j) => { d.pick(j); d.find({ deg, q: deg === 'VI' ? 'MIN' : 'MAJ', inv: 0, beats: B }, 'add'); });
    same(at(), [0, B, 2 * B, 3 * B]); tell('four chords');
    d.snap(0.5); d.long(1, B / 2); same(at(), [0, B, 1.5 * B, 3 * B]); tell('the second half as long');
    d.split(2, 2 * B); same(at(), [0, B, 1.5 * B, 2 * B, 3 * B]); assert.equal(d.i(), 3); tell('the third split at its bar');
    d.snap(0); d.long(0, B - 2 / 3); same(at(), [0, B - 2 / 3, 1.5 * B, 2 * B, 3 * B]); tell('a line two thirds sooner');
    d.long(2, 0); same(at(), [0, B - 2 / 3, 1.5 * B, 3 * B]); tell('onto its other end: gone');
    d.long(3, 2 * B); same(at(), [0, B - 2 / 3, 1.5 * B, 3 * B]); assert.equal(H.starts([...l(), {}]).at(-1), 5 * B); tell('the last a bar longer');
    w('  ' + hand.log.length + ' motions\n');
  }
  process.exit();
})().catch(e => { w(String(e.stack)); process.exit(1); });
