// A part of another material (thing.spl's `made`): the song keeps it, one step takes it back, and it is heard as physics says. With the
// usual materials an instrument is what it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, SR, db, instrument, near, note, rms, start, drumAtMetre } from './harness.mjs';

const of = (kind, made, set = {}) => { const s = instrument(kind)(set); s.things[0].made = made; return T.state(s); };
const hear = async (kind, made, n, secs = 2, set = {}, o = {}) => (await start(of(kind, made, set), { note: n, ...o })).render(secs);
/** what it has between two pitches, dB, from so many seconds on */
const band = ({ L }, lo, hi, secs, n = 8192) => { let e = 0; const from = Math.round(secs * SR); for (let f = lo; f < hi; f += SR / n * 2) { let r = 0, i = 0; for (let k = 0; k < n; ++k) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * k / n), a = 2 * Math.PI * f * k / SR; r += L[from + k] * w * Math.cos(a); i += L[from + k] * w * Math.sin(a); } e += r * r + i * i; } return 10 * Math.log10(e); };
const falls = (b, from, to) => (db(rms(b, from * SR, (from + 0.2) * SR)) - db(rms(b, to * SR, (to + 0.2) * SR))) / (to - from);

test('the song keeps what a part is of, and only what it can be', () => {
  const s = of('marimba', { BAR: 'glass', 'BAR.3': 'maple', 'BAR.4': 'glass', 'BAR.99': 'maple', BELL: 'maple' });
  assert.deepEqual({ ...s.things[0].made }, { BAR: 'glass', 'BAR.3': 'maple' });
  assert.equal(T.material(s.things[0], 'BAR', 3), 'maple'); assert.equal(T.material(s.things[0], 'BAR', 5), 'glass');
  assert.equal(of('marimba', { BAR: 'rosewood' }).things[0].made, undefined);
  const one = T.acts.make(s, { slot: 0, part: 'BAR', one: 3, of: 'rosewood' }); assert.equal(T.material(one.things[0], 'BAR', 3), 'rosewood', 'one of the usual among others');
  const all = T.acts.make(one, { slot: 0, part: 'BAR', of: 'rosewood' }); assert.equal(all.things[0].made, undefined);
  assert.equal(typeof T.acts.make(s, { slot: 0, part: 'BAR', of: 'gut' }), 'string', 'it says why not');
});
test('a glass bar of the same shape is higher, softer, and rings longer; the bar beside it is as it was', async () => {
  const [wood, glass] = await Promise.all([hear('marimba', {}, 60, 3), hear('marimba', { 'BAR.12': 'glass' }, 60, 3)]);
  near(note(glass, 0.3) - note(wood, 0.3), 12 * Math.log2(Math.sqrt(70 / 2500) / Math.sqrt(13.9 / 835)), 0.25, 'as sound is quicker in it');
  assert(falls(glass, 0.3, 1.2) < 0.7 * falls(wood, 0.3, 1.2), 'it rings longer');
  const [a, b] = await Promise.all([hear('marimba', {}, 62), hear('marimba', { 'BAR.12': 'glass' }, 62)]); assert.deepEqual(a.L, b.L);
});
test('gut on the guitar keeps its note and loses its top sooner; steel keeps its top', async () => {
  const [nylon, gut, steel] = await Promise.all([{}, { STRINGS: 'gut' }, { STRINGS: 'springSteel' }].map(m => hear('guitar', m, 64)));
  near(note(gut, 0.3), note(nylon, 0.3), 0.1, 'gut'); near(note(steel, 0.3), note(nylon, 0.3), 0.1, 'steel');
  const top = b => band(b, 3500, 6000, 0.3), low = b => band(b, 200, 1000, 0.3); assert(top(gut) < top(nylon) - 2); assert(top(steel) > top(nylon) + 8); assert(Math.abs(low(gut) - low(nylon)) < 1);
});
test('leather and bare wood on the piano are far brighter than felt, and hardly louder', async () => {
  const [felt, leather, wood] = await Promise.all([{}, { HAMMERS: 'leather' }, { HAMMERS: 'beech' }].map(m => hear('piano', m, 60)));
  for (const b of [leather, wood]) { assert(band(b, 3500, 6000, 0.1) > band(felt, 3500, 6000, 0.1) + 8); assert(Math.abs(db(rms(b)) - db(rms(felt))) < 2); }
});
test('a stick of iron gives the skin more than one of beech', async () => {
  const [beech, iron] = await Promise.all([{}, { STICKS: 'iron' }].map(m => drumAtMetre(60, {}, [], m))); assert(db(rms(iron)) > db(rms(beech)) + 2);
});
test('a wooden bell is played as the brass one, and knocks where that one rings', async () => {
  const set = { HAMMER: 3, SWING: 100 }, quiet = { note: null };
  const [brass, wood] = await Promise.all([hear('trombone', {}, null, 4, set, quiet), hear('trombone', { BELL: 'maple' }, null, 4, set, quiet)]);
  const tail = b => { let p = 0, at = 0; for (let i = 0; i < b.L.length; ++i) if (Math.abs(b.L[i]) > p) { p = Math.abs(b.L[i]); at = i; } return db(rms(b, at, at + 2400)) - db(rms(b, Math.min(at + 14400, b.L.length - 4800), Math.min(at + 19200, b.L.length))); };
  assert(tail(wood) > tail(brass) + 12, `${tail(brass)} ${tail(wood)}`);
  const [a, b] = await Promise.all([hear('trombone', {}, 58), hear('trombone', { BELL: 'maple' }, 58)]); near(note(b, 1), note(a, 1), 0.02, 'the same note');
});
