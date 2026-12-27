// The guitar and what is put on it and in it (ui/table/things/guitar, src/stellate88/table/Guitar.h, Guitar.cpp, Deeds.h).
//   node tests/table/guitar.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, change, peak, note, near, rms, db, SR, instrument } from './harness.mjs';

standard('guitar', { note: 45, silent: {}, air: true, edge: 12 });
const guitar = instrument('guitar'), play = async (o, lies, n = 45) => (await start(guitar(o, lies), { notes: [[0, n, 16]] })).render(1.2), at = (b, from, to) => db(rms(b, from * SR, to * SR));

test('it is in tune on every string', async () => { for (const n of [40, 47, 52, 57, 62, 69, 76]) near(note(await play({}, [], n), 0.4), n, 0.05, 'note ' + n); });
test('a chord takes a string for each note, and a seventh note takes one away', async () => {
  const chord = async notes => { const e = await start(guitar(), { notes: notes.map(n => [0, n, 8]) }); e.render(0.3); return e.status().tabletop.things[0].slice(3, 9).map(x => x % 32 - 1); };
  assert.deepEqual(await chord([40, 47, 52, 56, 59, 64]), [0, 2, 2, 1, 0, 0]); assert.equal((await chord([40, 47, 52, 56, 59, 64, 67])).filter(x => x >= 0).length, 6);
});
test('a peg lets one string down, and while it rings', async () => {
  near(note(await play({ PEG2: -5 }), 0.4), 40, 0.08, 'A down to E'); near(note(await play({ PEG1: -5 }), 0.4), 45, 0.05, 'another string'); const e = await start(guitar(), { notes: [[0, 45, 32]] }); e.render(0.5); change(e, guitar({ PEG2: -5 })); near(note(e.render(1), 0.3), 40, 0.1, 'let down under a ringing string');
});
test('under the capo nothing can be played', async () => { near(note(await play({ CAPO: 5 }, [], 40), 0.4), 45, 0.05, 'the open string at the fifth fret'); near(note(await play({ CAPO: 5 }, [], 57), 0.4), 57, 0.05, 'over it, as before'); });
test('a screw splits the string where it is, and a cloth takes its ring', async () => {
  near(note(await play({}, [['screw', 5, 50]]), 0.3), 57, 0.4, 'in the middle: an octave up'); const whole = await play({}), cloth = await play({}, [['cloth', 40, 80]]); assert(at(cloth, 0.6, 1.1) < at(whole, 0.6, 1.1) - 8, `${at(whole, 0.6, 1.1)} ${at(cloth, 0.6, 1.1)}`);
});
test('the air in the box goes up when there is less of it, or a wider way out', async () => { const whole = at(await play({}), 0.05, 0.3), brick = at(await play({}, [['brick', 7, 50]]), 0.05, 0.3), hole = at(await play({}, [['hole', 120, 50]]), 0.05, 0.3); assert(brick < whole - 1.5, `bricks ${whole} ${brick}`); assert(hole < whole - 1.5, `hole ${hole}`); });
test('a finger that hits it is heard, harder is louder', async () => { const hit = async how => { const e = await start(guitar(), { note: null }); e.render(0.3); assert.equal(e.call('tabletopHand', 0, 0, 0, 'HIT', 0, 0.2, how), true); return peak(e.render(0.5)); }, a = await hit(0.3), b = await hit(1); assert(a > 0.002 && b > 2 * a, `${a} ${b}`); });
