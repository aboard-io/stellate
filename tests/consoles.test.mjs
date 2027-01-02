// CONSOLES (docs/CONSOLES.md): the data is sound, a console goes on in one undo step, turns by its amount, comes off with
// the song as it was, and leaves what you changed since alone.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { M, Doc, C, clone } from './hosts-kit.mjs';
const read = f => JSON.parse(readFileSync(new URL('../ui/' + f, import.meta.url), 'utf8')), P = window.S88Consoles, A = window.S88App, L = window.S88L;
const Ks = read('presets/consoles.json'), mics = read('presets/mics.json'), eras = read('presets/masters.json'), places = read('presets/speakers.json'); Object.assign(L.presets, { consoles: Ks, mics, masters: eras, speakers: places }); const load = L.fetchJSON; L.fetchJSON = async f => (/heard|consoles|mics|masters|speakers/.test(f) ? read(f) : load(f));
// every sort of value at its default is as good as not there
const plain = x => { const s = clone(x); delete s.console; delete s.mixWas; for (const t of s.tracks) { delete t.mixWas; t.joins ??= []; t.width ??= 100; t.dynamics ??= 100; } return s; };

for (const K of Ks) { assert.deepEqual(P.wrong(K), [], K.name); assert(K.about && K.parts.every(p => p.why && p.is), K.name + ' says why'); }
assert(P.wrong({ name: 'x', parts: [{ for: ['LEAD'], wet: { barn: -9 } }] }).length >= 2, 'a room it has not got, and nothing for ANY');
{ // every genre has a console, no genre is named by two, and every name in the data is a real one
  const G = read('genres.json').genres, named = Ks.flatMap(k => k.genres || []), fams = Ks.flatMap(k => k.families || []); for (const g of G) assert(P.forGenre(Ks, g), g.name + ' has no console');
  for (const g of G.filter(g => g.console)) assert(Ks.some(k => k.name === g.console), g.name + ' names ' + g.console); assert.equal(new Set(named).size, named.length); assert.equal(new Set(fams).size, fams.length);
  for (const n of named) assert(G.some(g => g.name === n), n); for (const f of fams) assert(G.some(g => g.family === f), f);
  for (const f of Ks.flatMap(k => k.folders || [])) assert(G.some(g => g.folder === f), f); assert.equal(P.forGenre(Ks, G.find(g => g.name === 'FUGUE')).name, 'Chamber');
  for (const K of Ks) { assert(['reported', 'partly', 'guess'].includes(K.basis), K.name); for (const p of K.parts) if (p.mic) assert(mics.some(m => m.name === p.mic[0]), p.mic[0]); if (K.hall && K.hall.heard) assert(mics.some(m => m.name === K.hall.heard)); } }
{ // a microphone's extra bass when close: published figures for the two patterns, and none for one that hears all round
  for (const [lean, m, db] of [[1, .05, 20.8], [1, .3, 6.3], [.5, .15, 6.3], [.5, .3, 2.6], [0, .05, 0]]) assert(Math.abs(P.near(lean, m) - db) < .15, lean + ' at ' + m); }
{ // a seat twice as far is about 6 dB softer direct, and hears more of the room
  const h = Ks.find(k => k.hall).hall, near = P.seat(h, [0, 5]), far = P.seat(h, [0, 10.5]); assert(near.db - far.db > 4 && near.db - far.db < 7); assert(far.wet > near.wet + 3); assert(P.seat(h, [-4, 3.5]).pan < -50); }

{ // a new singer with words has 8 dB less of the hall than her seat gives; humming, or the old voice, has all of it
  const K = Ks.find(k => k.name === 'Chamber'), wet = (engine, w) => { const s = clone(M.song), t = s.tracks[3]; t.mode = 0; t.sounds = []; t.patch = M.patch({ name: 'Lead singer, sung', ops: [M.op({ type: 'VOICE', engine })] });
    t.patterns[0].notes = [{ s: 0, n: 64, l: 4, v: 100, ...(w && { w }) }]; return P.plan(s, s, K, 100, null, null, { mics }).ops.find(o => o.path.join() === 'tracks,3,sends').value[0]; };
  assert(Math.abs(20 * Math.log10(wet(6, 'song') / wet(6)) + 8) < .3); assert.equal(wet(5, 'song'), wet(6)); }

// A console may replace unaddressed devices, but moving an automated one
// leaves its pattern or patch addressing another effect (or an empty slot).
{
  const song=clone(M.song), track=song.tracks[1];
  track.inserts=[M.insert({type:'LIMITLAB'}),M.insert({type:'FUZZLAB'}),M.insert({type:'FILTERLAB'})];
  Object.assign(track,M.gridOf(track));
  track.patterns[0].lanes=[{dst:'INSERT 3 MIX',vals:[0,127]}];
  track.patch.mod=[{dst:'INSERT 2 P1',src:1,amt:50}];
  const desk=Ks.find((/** @type {{name:string}} */ k)=>k.name==='Chamber');
  const {ops}=P.plan(song,song,desk,100,null,null,{mics});
  const mixed=Reflect.get(window,'S88Ops').applyAll(song,ops);
  assert.deepEqual(mixed.tracks[1].inserts.slice(1).map((/** @type {{type:string}} */ x)=>x.type),['FUZZLAB','FILTERLAB']);
  assert.deepEqual(P.before(mixed).tracks[1].inserts,track.inserts);
}
const start = plain(M.song);
for (const K of Ks) {
  const n = Doc.history.length; await C.exec('mix.console', { value: K.name });
  assert.equal(M.song.console.name, K.name); assert.equal(A.consoleNow().name, K.name); assert.notDeepEqual(plain(M.song), start);
  assert.equal(Doc.history.length, n + 1, 'one undo step'); assert.deepEqual(Doc.errors, []);
  assert.equal(P.plan(M.song, P.before(M.song), K, 100, null, read('presets/heard.json'), { mics }).ops.length, 0, 'on twice is on once'); assert.deepEqual(plain(P.before(M.song)), start, 'the song under it');
  assert(A.consoleSays().rows.every(r => r.said.length && r.part), 'every part is accounted for');
}
await C.exec('mix.consoleOff'); assert.deepEqual(plain(M.song), start, 'off is as it was'); assert(!M.song.console && M.song.tracks.every(t => !t.mixWas));

// the amount goes there steadily, and to 100 is all of it
await C.exec('mix.console', { value: Ks[0].name }); const full = plain(M.song), width = M.song.mix.width;
await C.exec('mix.consoleAmount', { value: 50 }); const half = M.song.mix.width; assert(half > 100 && half < width); await C.exec('mix.consoleAmount', { value: 100 }); assert.deepEqual(plain(M.song), full);
// a drag follows the hand at once, and is one step; let go where it began, it is the song that it was
{ const n = Doc.history.length; await C.exec('mix.consoleAmount', { value: 90, drag: 1 }, { merge: 'desk' }); await A.consoleReady(); for (const value of [70, 50]) C.exec('mix.consoleAmount', { value, drag: 1 }, { merge: 'desk' }); assert.equal(M.song.mix.width, half); C.exec('mix.consoleAmount', { value: 100, drag: 1 }, { merge: 'desk' }); assert.deepEqual(plain(M.song), full); assert(Doc.history.length <= n + 1); }
// what you change is yours: another console and none at all leave it alone
Doc.dispatch([{ op: 'set', path: ['tracks', 0, 'pan'], value: 33 }], { label: 'PLACE' }); await C.exec('mix.consoleOff'); assert.equal(M.song.tracks[0].pan, 33);
const back = clone(M.song); back.tracks[0].pan = start.tracks[0].pan; assert.deepEqual(plain(back), start);
// the engine and the song's text are not sent the memory of it
await C.exec('mix.console', { value: Ks[2].name }); assert(!/mixWas/.test(window.S88SongSpl.write ? window.S88SongSpl.write(M.song) : ''));
await C.exec('mix.consoleOff'); assert(!M.song.console);

// a master by era, with a console and without; it stays when the console changes, and off is as it was
const plainNow = plain(M.song); await C.exec('mix.era', { value: 'Single, 1965' }); assert.equal(M.song.mix.width, 0); assert.equal(A.eraNow().name, 'Single, 1965'); assert.equal(A.consoleNow(), null);
await C.exec('mix.console', { value: 'Dry layers' }); assert.equal(M.song.mix.width, 0, 'the era is over the console'); await C.exec('mix.era', { value: 'OFF' }); assert(M.song.mix.width > 100); await C.exec('mix.consoleOff'); assert.deepEqual(plain(M.song), plainNow);
// a microphone for one part, on its own and over a console's
await C.exec('track.mic', { t: 0, value: 'Ribbon' }); assert.equal(M.song.tracks[0].mic.name, 'Ribbon'); assert.notDeepEqual(plain(M.song), plainNow); assert(M.song.tracks.slice(1).every(t => !t.mixWas), 'only that part');
await C.exec('mix.console', { value: 'Dry layers' }); assert.equal(A.consoleSays().rows[0].mic.m.name, 'Ribbon'); await C.exec('mix.consoleOff'); await C.exec('track.mic', { t: 0, value: 'OFF' }); { const s = clone(M.song); for (const t of s.tracks) delete t.mic; assert.deepEqual(plain(s), plainNow); }
// your habits: a change of one part's level is learnt for its role, used by the next console, and forgotten when asked
await C.exec('mix.console', { value: 'Dry layers' }); assert.equal(A.mixChanges(), null, 'nothing changed yet'); { const t = M.song.tracks.findIndex(t => t.level > 5 && t.level < 90); Doc.dispatch([{ op: 'set', path: ['tracks', t, 'level'], value: M.song.tracks[t].level / 2 }], { label: 'LEVEL' }); }
assert(A.mixChanges()); await C.exec('mix.learn'); assert.equal(A.habitSongs(), 1); const h = A.habit(); assert(h && Object.values(h).some(r => r.level < -.9), JSON.stringify(h)); await C.exec('mix.console', { value: 'Small desk' }); assert.deepEqual(M.song.console.habit, h); await C.exec('mix.forget'); assert.equal(A.habit(), null);
{ // does it help? someone who always wants the voice 3 dB up and the pads 4 down, give or take 1.5: the next song needs less doing the more are learnt
  let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5, want = { VOICE: 3, PAD: -4, BASS: 0, DRUMS: 1 }, song = () => Object.fromEntries(Object.keys(want).map(k => [k, { level: want[k] + rnd() * 3, room: 0 }]));
  const left = n => { let e = 0; for (let i = 0; i < 200; ++i) { const h = P.habit(Array.from({ length: n }, song)) || {}, next = song(); for (const k in want) e += Math.abs(next[k].level - ((h[k] || {}).level || 0)); } return e / 800; }; const e = [0, 1, 3, 8].map(left); assert(e[1] < e[0] && e[2] < e[1] && e[3] < e[2], e.join()); console.log('     changes left to make, after 0, 1, 3 and 8 songs: ' + e.map(x => x.toFixed(1) + ' dB').join(', ')); }
await C.exec('mix.listen', { value: 'Phone' }); assert.equal(A.listening, 'Phone'); await C.exec('mix.listen', { value: 'OFF' }); assert.equal(A.listening, '');
assert.deepEqual(Doc.errors, []);
console.log('ok   consoles: ' + Ks.map(k => k.name).join(', '));
