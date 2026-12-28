// The Drop (ui/table/things/the-drop, src/stellate88/table/TheDrop.h).
//   node tests/table/the-drop.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, usual, change, rms, db, peak, SR } from './harness.mjs';

standard('the-drop', { silent: {} });

const BAR = 2; // seconds, at 120 a minute
const drop = (set = {}) => usual('the-drop', { DROP: 100, LANDS: 3, ...set }), told = (e, slot = 1) => e.status().tabletop.things[slot].slice(3);
const first = ({ L }, from = 0) => { for (let i = Math.round(from * SR); i < L.length; ++i) if (Math.abs(L[i]) > 1e-4) return i; return -1; };
/** how strong one frequency is in a stretch of sound, dB */
const at = ({ L }, hz, from, secs) => { let re = 0, im = 0; const n = Math.round(secs * SR), o = Math.round(from * SR); for (let i = 0; i < n; ++i) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), a = 2 * Math.PI * hz * i / SR; re += L[o + i] * w * Math.cos(a); im += L[o + i] * w * Math.sin(a); } return db(4 * Math.hypot(re, im) / n); };
const HZ = n => 440 * 2 ** ((n - 69) / 12);
const same = (a, b, most, why) => { let d = 0; for (let i = 0; i < a.L.length; ++i) d = Math.max(d, Math.abs(a.L[i] - b.L[i]), Math.abs(a.R[i] - b.R[i])); assert(d <= most, `${why}: they differ by ${d}`); };

test('it lands on the bar, from any height, within half a millisecond', async () => {
  const note = await start(table([['in'], ['out', 40]], [[0, 0, 1, 0]]), { notes: [[32, 60, 16]] }), beat = first(note.render(2.1 * BAR)); // (a note struck on that beat, heard as late as all is)
  for (const HEIGHT of [100, 40, 0]) { const e = await start(drop({ HEIGHT }), { note: null }), i = first(e.render(2.1 * BAR)); assert(Math.abs(i - beat) <= 24, `from ${HEIGHT} it is heard at ${i}, a note at ${beat}`); }
});
test('it comes down on what stands there, and lies on that', async () => {
  const s = more => table([['in', -120, 0], ['the-drop', 0, 0, { DROP: 100, LANDS: 2, HEIGHT: 100 }], ['out', 160, 0], ...more], [[0, 0, 1, 0], [1, 0, 2, 0]]);
  const go = async more => { const e = await start(s(more), { note: null }), at = first(e.render(1.5 * BAR)); e.render(4 * BAR - 1.5 * BAR - 0.1); return { at: at / SR, told: told(e) }; };
  const bare = await go([]), on = await go([['pipes', 40, 0]]);
  assert(Math.abs(bare.told[0]) < 0.2 && Math.abs(bare.told[10]) + Math.abs(bare.told[11]) < 0.01, 'on the table it lies flat: ' + bare.told.join(' '));
  assert(on.at < bare.at - 0.01, `it is heard at ${on.at}, on the table at ${bare.at}`); assert(on.told[0] > 0.5 || Math.abs(on.told[10]) + Math.abs(on.told[11]) > 0.05, 'it does not lie as on the table: ' + on.told.join(' '));
});
test('it falls as things fall: the higher, the earlier it is let go', async () => {
  const goes = async HEIGHT => { const e = await start(drop({ HEIGHT }), { note: null }); e.render(2 * BAR - 1); for (let t = 1; t > 0; t -= 0.005) { if (told(e)[1] === 2) return t; e.render(0.005); } return 0; };
  for (const [HEIGHT, cm] of [[0, 15], [50, 97.5], [100, 180]]) { const t = await goes(HEIGHT), g = Math.sqrt(2 * cm / 981); assert(Math.abs(t - g) < 0.011, `from ${cm} cm it is let go ${t} s before the bar, by gravity ${g}`); }
});
test('the landing is the same in blocks of any size, and when the song begins on that bar', async () => {
  const go = async blocks => (await start(drop({ HEIGHT: 80 }), { note: 48 })).render(3 * BAR, blocks), a = await go([128]);
  same(a, await go([64]), 2e-6, 'in blocks of 64'); same(a, await go([128, 32, 256, 16]), 2e-6, 'in blocks of all sizes');
  const e = await start(drop({ HEIGHT: 80 }), { note: null, from: 2 }), x = e.render(0.5), whole = await start(drop({ HEIGHT: 80 }), { note: null }), y = whole.render(2 * BAR + 0.5);
  assert(Math.abs(db(rms(x)) - db(rms(y, 2 * BAR * SR))) < 0.5, 'begun on its bar, it lands there as loud'); assert.equal(told(e)[1], 3);
  const later = await start(drop(), { note: null, from: 5 }), z = later.render(1); assert.equal(told(later)[0], 0, 'begun after it, it lies there'); assert(peak(z) < 1e-5, 'and is silent');
});
test('let go by hand it lands on the next bar line there is time for, a new round or not', async () => {
  for (const [press, lands] of [[0.5, 1], [1.9, 3], [3.6, 4], [3.9, 5]]) { // in bars; a round is four
    const e = await start(usual('the-drop', { HEIGHT: 100 }), { note: null }); e.render(press * BAR); change(e, usual('the-drop', { HEIGHT: 100, DROP: 100 }));
    const x = e.render(3 * BAR), i = first(x) / SR + press * BAR, want = lands * BAR; assert(Math.abs(i - want) < 0.003, `let go at bar ${press}, it lands at ${i / BAR}, not ${lands}`); e.render(3 * BAR); assert.equal(told(e)[0], 0, 'and stays there');
  }
});
test('with the song stopped it falls too', async () => {
  const e = await start(usual('the-drop', { HEIGHT: 50 }), { note: null, playing: false }); e.render(1); change(e, usual('the-drop', { HEIGHT: 50, DROP: 100 })); const x = e.render(5); assert(peak(x) > 0.1); assert.equal(told(e)[1], 3);
});
test('put back as it was it is hoisted, whole, and nothing clicks', async () => {
  const e = await start(drop({ LANDS: 2 }), { note: null }); e.render(BAR + 1.5); change(e, usual('the-drop')); const x = e.render(0.5), y = e.render(3); let d = 0, was = 0;
  for (let i = 2; i < x.L.length; ++i) { const j = Math.abs(x.L[i] - 2 * x.L[i - 1] + x.L[i - 2]); if (i > 200) d = Math.max(d, j); else was = Math.max(was, j); } assert(d < was * 2.5 + 0.002, `a step of ${d} beside ${was}`);
  assert(peak(y) > 1e-4, 'its strings ring on'); assert(Math.abs(told(e)[0] - 64.5) < 0.1, 'it hangs at ' + told(e)[0]);
});
test('the lower it hangs, the more its strings hear', async () => {
  const sings = async HEIGHT => { const e = await start(usual('the-drop', { HEIGHT, DRY: 0 }), { note: 60 }); e.render(1.5); return db(rms(e.render(1))); }, low = await sings(0), mid = await sings(50), high = await sings(100);
  assert(low > mid + 5 && mid > high + 3, `${low}, ${mid}, ${high} dB`);
});
test('it is as loud as what goes in, within a decibel', async () => {
  let all = 0; for (const note of [48, 60, 64, 67]) { const p = await start(table([['in'], ['out', 40]], [[0, 0, 1, 0]]), { note }), e = await start(usual('the-drop'), { note }); p.render(1); e.render(1); all += (db(rms(e.render(1))) - db(rms(p.render(1)))) / 4; } assert(Math.abs(all) < 1, all + ' dB');
});
test('the strings go on when the sound stops, and the felt says which', async () => {
  const ring = async (set, notes = [[0, 60, 4], [0, 61, 4]]) => { const e = await start(usual('the-drop', { HEIGHT: 0, STRINGS: 100, ...set }), { notes }); return e.render(3); };
  const free = await ring({ FELT: 0 }), major = await ring({ FELT: 50 }), none = await ring({ STRINGS: 0 }); // (the song is in C)
  assert(at(free, HZ(60), 1, 1) > at(none, HZ(60), 1, 1) + 25, 'it rings where nothing else does'); assert(at(free, HZ(61), 1, 1) > -60);
  assert(Math.abs(at(major, HZ(60), 1, 1) - at(free, HZ(60), 1, 1)) < 4, 'C is left to sing'); assert(at(major, HZ(61), 1, 1) < at(free, HZ(61), 1, 1) - 25, 'C sharp has felt');
});
test('the crash is in the chord too', async () => {
  const e = await start(drop({ LANDS: 2, FELT: 50, HEIGHT: 100 }), { note: null }), x = e.render(BAR + 3), mean = list => list.reduce((s, n) => s + at(x, HZ(n), BAR + 1, 1.5), 0) / list.length;
  const inn = mean([48, 52, 55, 60, 64, 67]), out = mean([49, 51, 54, 61, 63, 66]); assert(inn > out + 20, `the chord ${inn} dB, the rest ${out}`);
});
test('it is never over full scale, whatever is played and however far it falls', async () => {
  for (const [voice, note] of [['SAW', 36], ['SQUARE', 60]]) for (const DRY of [0, 100]) { const e = await start(drop({ LANDS: 2, HEIGHT: 100, CRASH: 100, STRINGS: 100, FELT: 0, RING: 100, DRY }), { note, voice }), p = peak(e.render(BAR + 1)); assert(p < 1 && p > 0.4, `${voice} ${DRY}: ${p}`); }
});
test('its strings beat the blow by ringing: a transient, then seconds', async () => {
  const e = await start(drop({ LANDS: 2, HEIGHT: 100 }), { note: null }), x = e.render(BAR + 5), lev = (a, b) => db(rms(x, (BAR + a) * SR, (BAR + b) * SR)), hit = lev(0.001, 0.05), soon = lev(0.25, 0.4), late = lev(3, 3.5);
  assert(hit > soon + 5, `${hit} and then ${soon}`); assert(late > soon - 30, `after three seconds ${late}`);
});
test('the others on the table feel it land: the knock through the wood, the air from under it', async () => {
  const s = more => table([['in', -120, 0], ['the-drop', 0, 0, { DROP: 100, LANDS: 2, HEIGHT: 100, ...more }], ['out', 160, 0], ['fan', 80, 80, { SPEED: 0, AIR: 0 }, 225]], [[0, 0, 1, 0], [1, 0, 2, 0]]);
  const e = await start(s(), { note: null }); e.render(BAR - 0.7); assert.equal(told(e, 3)[3], 0); let shake = 0, turns = 0; for (let i = 0; i < 100; ++i) { e.render(0.02); shake = Math.max(shake, told(e, 3)[3]); turns = Math.max(turns, told(e, 3)[1]); }
  assert(shake > 0.1, 'the fan rattles: ' + shake); assert(turns > 0.02, 'and turns in the air: ' + turns);
});
test('when it has rung out it sleeps', async () => {
  const e = await start(drop({ LANDS: 2, RING: 0, HEIGHT: 100 }), { note: null }); e.render(BAR + 7); const x = e.render(1); assert.equal(peak(x), 0);
});
