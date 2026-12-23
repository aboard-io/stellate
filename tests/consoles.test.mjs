// CONSOLES (docs/CONSOLES.md): the data is sound, a console goes on in one undo step, turns by its amount, comes off with
// the song as it was, and leaves what you changed since alone.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { M, Doc, C, clone } from './hosts-kit.mjs';
const read = f => JSON.parse(readFileSync(new URL('../ui/' + f, import.meta.url), 'utf8')), P = window.S88Consoles, A = window.S88App, L = window.S88L;
const Ks = read('presets/consoles.json'); L.presets.consoles = Ks; const load = L.fetchJSON; L.fetchJSON = async f => (/heard|consoles/.test(f) ? read(f) : load(f));
// every sort of value at its default is as good as not there
const plain = x => { const s = clone(x); delete s.console; delete s.mixWas; for (const t of s.tracks) { delete t.mixWas; t.width ??= 100; t.dynamics ??= 100; } return JSON.stringify(s); };

for (const K of Ks) { assert.deepEqual(P.wrong(K), [], K.name); assert(K.about && K.parts.every(p => p.why && p.is), K.name + ' says why'); }
assert(P.wrong({ name: 'x', parts: [{ for: ['LEAD'], wet: { barn: -9 } }] }).length >= 2, 'a room it has not got, and nothing for ANY');
for (const g of (read('genres.json').genres || read('genres.json')).filter(g => g.console)) assert(Ks.some(k => k.name === g.console), g.name + ' names ' + g.console);
{ // a seat twice as far is about 6 dB softer direct, and hears more of the room
  const h = Ks.find(k => k.hall).hall, near = P.seat(h, [0, 5]), far = P.seat(h, [0, 10.5]); assert(near.db - far.db > 4 && near.db - far.db < 7); assert(far.wet > near.wet + 3); assert(P.seat(h, [-4, 3.5]).pan < -50); }

const start = plain(M.song);
for (const K of Ks) {
  const n = Doc.history.length; await C.exec('mix.console', { value: K.name });
  assert.equal(M.song.console.name, K.name); assert.equal(A.consoleNow().name, K.name); assert.notEqual(plain(M.song), start);
  assert.equal(Doc.history.length, n + 1, 'one undo step'); assert.deepEqual(Doc.errors, []);
  assert.equal(P.plan(M.song, P.before(M.song), K, 100, null, read('presets/heard.json')).ops.length, 0, 'on twice is on once'); assert.equal(plain(P.before(M.song)), start, 'the song under it');
  assert(A.consoleSays().rows.every(r => r.said.length && r.part), 'every part is accounted for');
}
await C.exec('mix.consoleOff'); assert.equal(plain(M.song), start, 'off is as it was'); assert(!M.song.console && M.song.tracks.every(t => !t.mixWas));

// the amount goes there steadily, and to 100 is all of it
await C.exec('mix.console', { value: Ks[0].name }); const full = plain(M.song), width = M.song.mix.width;
await C.exec('mix.consoleAmount', { value: 50 }); const half = M.song.mix.width; assert(half > 100 && half < width); await C.exec('mix.consoleAmount', { value: 100 }); assert.equal(plain(M.song), full);
// what you change is yours: another console and none at all leave it alone
Doc.dispatch([{ op: 'set', path: ['tracks', 0, 'pan'], value: 33 }], { label: 'PLACE' }); await C.exec('mix.consoleOff'); assert.equal(M.song.tracks[0].pan, 33);
const back = clone(M.song); back.tracks[0].pan = JSON.parse(start).tracks[0].pan; assert.equal(plain(back), start);
// the engine and the song's text are not sent the memory of it
await C.exec('mix.console', { value: Ks[2].name }); assert(!/mixWas/.test(window.S88SongSpl.write ? window.S88SongSpl.write(M.song) : ''));
console.log('ok   consoles: ' + Ks.map(k => k.name).join(', '));
