// The buses, heard: what plays into one and what is sent to one, two of them, mute and solo, one into another, and a song saved
// and opened.
//   S88_ENGINE_DIR=build/NAME node tests/buses.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { test } from 'node:test';
import { M, C, Doc, O, clone, init, engine, rms } from './hosts-kit.mjs';

const S = window.S88Schema, SR = 48000, MIX = () => Object.assign(M.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, limiter: 0, monoBass: 0, consoleDrive: 0, consoleOn: 0, dither: 0, gain: 0 });
const tone = { ops: [{ type: 'OSC', wave: 0, level: 80, env: { a: 0, d: 0, s: 100, r: 5 } }], filter: 0, slop: 0 };
/** two tracks that each hold a tone, TRACK 0 the one that is played */
const song = async (change = () => {}) => {
  await init(2); const s = clone(M.song); s.mix = MIX(); s.buses = [];
  for (const t of [0, 1]) Object.assign(s.tracks[t], { mode: 0, patch: M.patch(tone), inserts: [], eq: M.EQ_DEFAULTS(), sends: [], out: 0, level: 80, pan: 0, human: 0 });
  change(s); return S.migrate(s);
};
const bus = (o = {}) => M.newBus(0, { level: 80, ...o }), fx = (type, o = {}) => M.insert({ type, mix: 100, ...o });
/** NOTE seconds of a note on each of TRACKS, and what comes after it */
const hear = async (s, { on = [0], note = 0.5, after = 0.5 } = {}) => {
  const e = await engine(s); for (const t of on) e.call('noteOn', t, 57 + 7 * t, 100); const a = e.stereo(note); for (const t of on) e.call('noteOff', t, 57 + 7 * t, 0); const b = e.stereo(after);
  return { note: rms(a.l), left: rms(a.l), right: rms(a.r), after: rms(b.l.subarray(4800)), tail: b.l };
};
const same = (a, b, text) => assert(Math.abs(20 * Math.log10(a / b)) < 0.1, `${text}: ${a} and ${b}`);

test('a track plays into a bus: as loud as its fader says, through its effects, and not beside it', async () => {
  const dry = await hear(await song()), into = f => song(s => { s.buses = [bus({ level: 100, ...f })]; s.tracks[0].out = 1; });
  same((await hear(await into())).note, dry.note, 'a bus at 100 changes nothing');
  assert((await hear(await into({ level: 0 }))).note < 1e-6, 'a bus turned down is silent');
  assert((await hear(await into({ pan: 100 }))).left < dry.left * 0.05, 'and stands where its pan says');
  assert((await hear(await into({ inserts: [fx('HALL')] }))).after > dry.after * 10 + 1e-4, 'the hall on it goes on');
});
test('a send to a bus: a tone with an echo after it, by how much is sent; two buses each have their own', async () => {
  const of = sends => song(s => { s.buses = [bus({ inserts: [fx('HALL')] }), bus({ inserts: [fx('ECHO')] })]; s.tracks[0].sends = sends; });
  const none = await hear(await of([])), hall = await hear(await of([80])), less = await hear(await of([40])), echo = await hear(await of([0, 80])), both = await hear(await of([80, 80]));
  assert(none.after < 1e-4, 'nothing sent, nothing after'); assert(hall.after > 1e-3 && echo.after > 1e-3, 'each is heard');
  assert(less.after < hall.after * 0.7, 'less sent, less heard'); assert(both.tail.every((v, i) => Math.abs(v - hall.tail[i] - echo.tail[i] + none.tail[i]) < 1e-3), 'and both are the two together');
});
test('a send that is turned up while the song is open sounds as it does ever after', async () => {
  const s = await song(s => { s.buses = [bus({ inserts: [fx('ECHO', { p: [2, 45, 50, 70] })] })]; }), e = await engine(s); e.play(1);
  const up = clone(s); up.tracks[0].sends = [100]; e.call('setSong', JSON.stringify(up));
  const one = () => { e.call('noteOn', 0, 57, 100); const a = e.play(0.5); e.call('noteOff', 0, 57, 0); e.play(6); return rms(a); }, first = one(); same(first, one(), 'the first note and the second');
});
test('mute and solo: a bus muted takes what plays into it; one in solo is heard with what feeds it', async () => {
  const of = f => song(s => { s.buses = [bus(), bus({ inserts: [fx('HALL')] })]; s.tracks[0].out = 1; s.tracks[1].sends = [0, 60]; f(s); }), two = { on: [0, 1] };
  const all = await hear(await of(() => {}), two), mute = await hear(await of(s => { s.buses[0].mute = 1; }), two), other = await hear(await of(() => {}), { on: [1] });
  same(mute.note, other.note, 'the first bus muted leaves the other track'); assert(mute.note < all.note);
  const solo = await hear(await of(s => { s.buses[0].solo = 1; }), two), alone = await hear(await of(() => {}), { on: [0] });
  same(solo.note, alone.note, 'a bus in solo is the track in it');
  const track = await hear(await of(s => { s.tracks[1].solo = 1; }), two); same(track.note, other.note, 'a track in solo'); assert(track.after > 1e-3, 'keeps its hall');
});
test('a bus into another, and one that would come back to it refused', async () => {
  const s = await song(s => { s.buses = [bus({ level: 100, out: 2 }), bus({ level: 100, inserts: [fx('HALL')] })]; s.tracks[0].out = 1; });
  assert((await hear(s)).after > 1e-3, 'through both'); Doc.load(clone(s));
  assert.equal(C.exec('bus.out', { g: 1, value: 1 }), false); assert.match(C.whyNot('bus.out', { g: 1, value: 1 }), /already goes to/); assert.equal(C.exec('bus.send', { g: 1, k: 0, value: 40 }), false);
});
test('saved and opened: the same buses and the same sound; sixteen of them, and no more', async () => {
  const s = await song(s => { s.buses = [bus({ name: 'Drums', color: 'RED', pan: -20 }), bus({ name: 'Hall', inserts: [fx('HALL')], sends: [0, 0] })]; s.tracks[0].out = 1; s.tracks[0].sends = [0, 50]; });
  Doc.load(clone(s)); const back = S.migrate(JSON.parse(JSON.stringify(Doc.own()))); assert.deepEqual(back.buses, s.buses); same((await hear(back)).note, (await hear(s)).note, 'heard');
  while (M.song.buses.length < 16) assert(C.exec('bus.add', {})); assert.equal(C.exec('bus.add', {}), false); assert.deepEqual([...S.validate(M.song)], []);
});
const F = new URL('fixtures/v5/', import.meta.url);
test('a note that is recorded is told to the page, and is in the song it asks for', async () => {
  const s = await song(q => { q.tracks[0].patterns[0].notes = []; }), e = await engine(s), was = e.status().songVersion;
  assert.equal(typeof was, 'number'); // (ui/bridge.js asks for the song when this changes)
  e.call('transport', { mode: 'PATTERN', rec: true }); e.call('play'); e.play(0.3); e.call('liveNoteOn', 0, 60, 100); e.play(0.3); e.call('liveNoteOff', 0, 60); e.play(0.3); e.status();
  assert.notEqual(e.status().songVersion, was);
  const got = e.call('getSong'); assert.deepEqual((typeof got === 'string' ? JSON.parse(got) : got).tracks[0].patterns[0].notes.map(n => n.n), [60]);
});
test('a song of version 4 is opened as the engine opens it', { skip: !existsSync(F) }, () => {
  const sorted = x => Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sorted(x[k])])) : x, list = readdirSync(F).filter(f => f.endsWith('.v4.json')); assert(list.length >= 4);
  for (const f of list) assert.deepEqual(sorted(S.migrateRaw(JSON.parse(readFileSync(new URL(f, F), 'utf8')))), sorted(JSON.parse(readFileSync(new URL(f.replace('.v4.', '.v5.'), F), 'utf8'))), f);
});
