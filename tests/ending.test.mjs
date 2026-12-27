// How long what was made is heard once a task is done (ui/os/core/ending.js): to a musical end, on a bar line, and never away from a hand.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { long, next, read } = createRequire(import.meta.url)('../ui/os/core/ending.js');
const close = (a, b, why) => assert(Math.abs(a - b) < 1e-6, `${why}: ${a}, not ${b}`);

// the time round is finished, then it is heard once whole
close(long({ pos: 20, loop: 32, bar: 16, bpm: 124 }), 12 + 32, 'two bars');
close(long({ pos: 5, loop: 16, bar: 16, bpm: 124 }), 11 + 32, 'one bar is too short to hear once: twice');
close(long({ pos: 5, loop: 12, bar: 12, bpm: 90 }), 7 + 24, 'in three');
close(long({ pos: 3, loop: 64, bar: 16, bpm: 124 }), 77, 'four bars, too long from the top: once round from here, to the bar line');
close(long({ pos: 3, loop: 512, bar: 16, bpm: 124 }), 61, 'a whole song: to the end of four bars');
close(long({ pos: 30, loop: 32, bar: 16, bpm: 124, heard: true }), 2 + 32, 'listened to already, and at its end: once more, or it is cut short');
close(long({ pos: 8, loop: 32, bar: 16, bpm: 124, heard: true }), 24, 'listened to already: heard out');

// whatever the tempo, the metre and the place: a bar line, in time to have heard something, and not for ever
for (const bpm of [50, 72, 90, 124, 174, 240]) for (const bar of [8, 12, 14, 16, 20]) for (const bars of [1, 2, 3, 4, 7, 8, 32]) for (const at of [0, .01, .37, .5, .99]) {
  const loop = bar * bars, pos = at * loop, n = long({ pos, loop, bar, bpm }), s = n * 15 / bpm, off = ((pos + n) % bar + bar) % bar;
  assert(Math.min(off, bar - off) < 1e-6, `on a bar line: ${[bpm, bar, bars, at]}`);
  assert(s >= 4 - 1e-6 && s <= Math.max(12, 4 + bar * 15 / bpm) + 1e-6, `about 4 to 12 seconds: ${s} at ${[bpm, bar, bars, at]}`);
}

/** seconds until it goes on. `song(t)` says how things are at t ms */
const run = (song, every = 50) => { let w = null; for (let t = 0; t < 90000; t += every) { w = next(w, { now: t, bpm: 120, bar: 16, loop: 32, playing: true, pos: t / 125 % 32, ...song(t) }); if (w.go) return t / 1000; } return Infinity; };
const near = (a, b, why) => assert(Math.abs(a - b) <= .11, `${why}: ${a}, not ${b}`);
near(run(() => ({})), 8, 'from the top: twice two bars at 120');
near(run(t => ({ edits: t < 3000 ? 0 : 1 })), 8, 'changed at 3 s: that time round, and once more');
near(run(t => ({ edits: t < 5000 ? 0 : 1 })), 12, 'changed at 5 s');
near(run(t => ({ held: t < 9000 })), 16, 'a hand that holds something is waited for, and then it is heard');
assert.equal(run(() => ({ held: true })), Infinity, 'for as long as it holds');
assert.equal(run(t => ({ edits: Math.floor(t / 2000) })), Infinity, 'and whoever goes on changing things stays');
near(run(() => ({ pos: null })), 8, 'music that cannot say where it is: by the clock');
near(run(() => ({ pos: 3 })), 9.7, 'it plays, and its place stands still: not for ever');
near(run(() => ({ playing: false })), 2.4, 'nothing plays: a short pause');
near(run(() => ({ playing: false, read: 5 })), 5, 'long enough to read');
near(run(t => ({ playing: t < 1000 })), 3.4, 'stopped: the pause from there');
near(run(t => ({ playing: t >= 1000 })), 8, 'started: heard from there');
near(run(t => ({ pos: (t / 125 + 1.5) % 32 })), 7.8, 'the bar line of the music, not of the clock');
near(run(t => ({ pos: (t / 125) * 1.01 % 32 })), 7.92, 'a clock that drifts from the music');
near(run(t => ({ pos: (t < 2000 ? t / 125 : t / 125 + 7) % 32 })), 7.12, 'the place jumps: the nearest bar line');
{ const o = { bpm: 120, bar: 16, loop: 32, playing: true, pos: 0 }, w = next(next(null, { ...o, now: 0 }), { ...o, now: 60000 }); assert(!w.go && w.left > 4, 'a page that slept hears it now'); }
// a song that is heard through parts of two, two and four bars, with words to read: it is waited for once, not again at each part
for (let from = 0; from < 128; from += 7) {
  const parts = [32, 32, 64], s = run(t => { let at = (from + t / 125) % 128, k = 0; while (at >= parts[k]) at -= parts[k++]; return { pos: at, loop: parts[k], heard: true, read: 8 }; });
  assert(s <= 14, `through parts of other lengths, from ${from}: ${s}`);
}
// what the card shows fills up, and never goes back while nobody touches anything
{ let w = null, was = 0; for (let t = 0; t < 7900; t += 50) { w = next(w, { now: t, bpm: 120, bar: 16, loop: 32, playing: true, pos: t / 125 % 32 }); assert(w.part >= was - 1e-9 && w.part <= 1); was = w.part; } assert(was > .97); }
assert(read('a word or two') > 1 && read('') === 1);
console.log('ending: heard to a musical end');
