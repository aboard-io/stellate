// A DRUMMER AT THE GRID: a beat, another bar four, a fill, the feel of it, and each time another mind about it. The way of a hand is
// what the page offers now: a menu that has the thing is used, and where none has, it is done step by step.
//   node tools/compose/drums.cjs [--steps] [--log] [--held] [PHONE=1]
'use strict';
const { drumDesk, KIT: K } = require('./drum-desk.cjs'), { main } = require('./play-jobs.cjs');
/** @typedef {Awaited<ReturnType<typeof drumDesk>>} DrumDesk */
const same = (/** @type {unknown} */ a, /** @type {unknown} */ b) => JSON.stringify(a) === JSON.stringify(b), EVEN = [0, 2, 4, 6, 8, 10, 12, 14], RUN = (/** @type {number} */ n) => Array.from({ length: n }, (_, i) => i);
const BEAT = { [K.kick]: [0, 8], [K.snare]: [4, 12], [K.hat]: EVEN };

/** the beat is there before the job begins, in so many bars */
const given = (/** @type {DrumDesk} */ d, /** @type {number} */ bars) => {
  d.run('pattern.length', { value: 16 * bars });
  d.run('note.add', { notes: RUN(bars).flatMap(b => Object.entries(BEAT).flatMap(([n, l]) => l.map(s => ({ s: b * 16 + s, n: +n, l: 1, v: 100 })))) });
  d.run('sel.set', { idxs: [] }); d.hand.clear();
};
/** the steps of a drum in a bar become these: what is over goes, and what is missing is written */
const steps = (/** @type {DrumDesk} */ d, /** @type {number} */ n, /** @type {number} */ bar, /** @type {number[]} */ want) => {
  const at = bar * 16, has = d.of(n, at, at + 16);
  for (const s of has.filter(q => !want.includes(q)).concat(want.filter(q => !has.includes(q)))) d.hit(at + s, n);
};
/** each bar of the pattern has these */
const bars = (/** @type {DrumDesk} */ d, /** @type {number} */ n, /** @type {number[]} */ want, /** @type {string} */ name, from = 0, to = 1e9) => RUN(d.pat().len / 16).slice(from, to).map((_, i) => (same(d.of(n, (from + i) * 16, (from + i + 1) * 16), want) ? '' : `${name} in bar ${from + i + 1}: ${want}, and there is ${d.of(n, (from + i) * 16, (from + i + 1) * 16)}`));
const v = (/** @type {DrumDesk} */ d, /** @type {number} */ s, /** @type {number} */ n) => d.at(s, n)?.v ?? 0;
/** bar four has to be a bar of its own: the pattern is made as long as that */
const four = (/** @type {DrumDesk} */ d) => d.length(4);

/** @type {import('./play-jobs.cjs').Trial<DrumDesk>[]} */
const JOBS = [
  ['a beat, then another kick', async (d, step) => {
    step('one bar');
    d.length(1);
    step('kick, snare, hats');
    steps(d, K.kick, 0, [0, 8]);
    d.row(K.snare, 'notes-fill-beats-2-and-4');
    d.row(K.hat, 'notes-fill-every-2-steps');
    d.key('space', 'transport.play');
    step('the kick is moved');
    steps(d, K.kick, 0, [0, 7, 10]);
    step('the hats breathe: loud on the beat');
    if (d.offered(K.hat, 'notes-loud-on-the-beat')) d.row(K.hat, 'notes-loud-on-the-beat');
    else { d.pad(K.hat); for (const s of [2, 6, 10, 14]) d.loud([[s, 70]]); }
    d.key('space', 'transport.stop');
    return [...bars(d, K.kick, [0, 7, 10], 'kick'), ...bars(d, K.snare, [4, 12], 'snare'), ...bars(d, K.hat, EVEN, 'hat'),
      Math.max(...[2, 6, 10, 14].map(s => v(d, s, K.hat))) < Math.min(...[0, 4, 8, 12].map(s => v(d, s, K.hat))) - 30 ? '' : 'the hats are all as loud'];
  }],
  ['bar four is another, then nearly the same again', async (d, step) => {
    given(d, 1);
    step('four bars of it');
    four(d);
    step('bar four: no second kick, an open hat, a soft snare');
    d.hit(48 + 8, K.kick);
    d.hit(48 + 14, K.hat); d.hit(48 + 14, K.open);
    d.hit(48 + 15, K.snare); d.pad(K.snare); d.loud([[48 + 15, 45]]);
    step('the kick comes back, and the soft snare goes');
    d.hit(48 + 8, K.kick);
    d.hit(48 + 15, K.snare);
    return [d.pat().len === 64 ? '' : 'four bars', ...bars(d, K.kick, [0, 8], 'kick'), ...bars(d, K.snare, [4, 12], 'snare'),
      ...bars(d, K.hat, EVEN, 'hat', 0, 3), ...bars(d, K.hat, EVEN.slice(0, -1), 'hat', 3), ...bars(d, K.open, [], 'open hat', 0, 3), ...bars(d, K.open, [14], 'open hat', 3)];
  }],
  ['a fill at the end of bar four, then a shorter one', async (d, step) => {
    given(d, 4);
    step('two beats of snare that grow, with nothing else');
    const fill = (/** @type {number} */ from, /** @type {number} */ to) => {
      if (d.offered(K.snare, 'notes-fill-last-beat')) { d.row(K.snare, to - from > 4 ? 'notes-fill-last-2-beats' : 'notes-fill-last-beat'); return; }
      d.brush(from, to, K.snare); d.pad(K.snare); d.loud([[from, 50], [to, 122]]);
      for (const n of [K.kick, K.hat]) for (const s of d.of(n, from, to + 1)) d.hit(from + s, n);
    };
    fill(56, 63);
    step('only the last beat');
    // (what it covered comes back: one step of undo is one press, and as many as there were)
    if (d.offered(K.snare, 'notes-fill-last-beat')) { d.undo(); fill(60, 63); }
    else {
      for (const s of [56, 57, 58, 59]) d.hit(s, K.snare);
      d.hit(56, K.kick); d.hit(56, K.hat); d.hit(58, K.hat);
      d.pad(K.snare); d.loud([[60, 50], [63, 122]]);
    }
    step('a crash where it goes round');
    d.hit(0, K.crash);
    const l = RUN(4).map(i => v(d, 60 + i, K.snare));
    return [...bars(d, K.kick, [0, 8], 'kick'), ...bars(d, K.hat, EVEN, 'hat', 0, 3), ...bars(d, K.hat, EVEN.slice(0, 6), 'hat', 3), ...bars(d, K.snare, [4, 12], 'snare', 0, 3),
      ...bars(d, K.snare, [4, 12, 13, 14, 15], 'snare', 3), ...bars(d, K.crash, [0], 'crash', 0, 1), l.every((x, i) => !i || x > (l[i - 1] ?? 0)) && (l[3] ?? 0) - (l[0] ?? 0) > 40 ? '' : 'the fill does not grow: ' + l];
  }],
  ['it swings, and one drum sounds other and softer', async (d, step) => {
    given(d, 1);
    d.key('space', 'transport.play');
    step('swing, and then less of it');
    d.swing(64); d.swing(57);
    step('another snare');
    const was = JSON.stringify(d.song().tracks[0]?.kit[K.snare]);
    d.sound(K.snare, 'snare');
    step('the hats lower, and then a little higher');
    d.level(K.hat, 60); d.level(K.hat, 75);
    d.key('space', 'transport.stop');
    const s = d.song(), level = s.tracks[0]?.kit[K.hat]?.strip?.level ?? 0;
    return [Math.abs(s.swing - 57) < 2 ? '' : 'swing 57, and it is ' + s.swing, JSON.stringify(s.tracks[0]?.kit[K.snare]) !== was ? '' : 'the same snare', Math.abs(level - 75) < 3 ? '' : 'the hats at 75, and they are at ' + level];
  }],
  // held back until the others are done with
  ['half time for the next part, with toms at its end', async (d, step) => {
    given(d, 1);
    d.run('section.add', { at: 1 }); d.hand.clear();
    step('the next part has a beat of its own');
    d.press('part 2', 760, 150, () => { d.U.k = 1; }); d.press('Make different', 1300, 636, () => d.run('cell.copyNotes', { k: 1, t: 0 }));
    step('half time');
    steps(d, K.kick, 0, [0]); steps(d, K.snare, 0, [8]);
    d.row(K.hat, 'notes-fill-every-beat');
    step('four bars, and toms at the end that grow');
    four(d);
    if (d.offered(K.tom, 'notes-fill-last-beat')) d.row(K.tom, 'notes-fill-last-beat');
    else { d.brush(60, 63, K.tom); d.pad(K.tom); d.loud([[60, 55], [63, 120]]); for (const s of d.of(K.hat, 60, 64)) d.hit(60 + s, K.hat); }
    d.hit(0, K.crash);
    step('the hats twice as often after all');
    if (d.offered(K.hat, 'notes-fill-last-beat')) { d.row(K.hat, 'notes-fill-every-2-steps'); d.row(K.tom, 'notes-fill-last-beat'); }
    else { d.row(K.hat, 'notes-fill-every-2-steps'); for (const s of [60, 62]) d.hit(s, K.hat); }
    const first = d.song().tracks[0]?.patterns[0]?.notes ?? [], l = RUN(4).map(i => v(d, 60 + i, K.tom));
    return [first.length === 12 ? '' : 'the first part is not as it was', ...bars(d, K.kick, [0], 'kick'), ...bars(d, K.snare, [8], 'snare'), ...bars(d, K.hat, EVEN, 'hat', 0, 3), ...bars(d, K.hat, EVEN.slice(0, 6), 'hat', 3),
      ...bars(d, K.tom, [12, 13, 14, 15], 'tom', 3), ...bars(d, K.crash, [0], 'crash', 0, 1), (l[3] ?? 0) - (l[0] ?? 0) > 40 ? '' : 'the toms do not grow: ' + l];
  }, true],
];
main(drumDesk, JOBS);
