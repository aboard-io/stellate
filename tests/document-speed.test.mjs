// WHAT ONE VALUE COSTS IN A LARGE SONG: 32 tracks and 64 sections. Work is counted, not timed, wherever it can be: a pattern and a
// section here know when they are read. One time is looked at, with much to spare.
//   node tests/document-speed.test.mjs
import { stores } from './song-stores.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url), H = require('./headless.js').boot();
await H.ready;
const { S88: M, S88Doc: D, S88Ops: O, S88C: C, S88Schema: S, S88Edits: E } = window, say = s => console.log('ok   ' + s);

/** Afrobeat, made large */
function large() {
  const s = S.readSong(JSON.parse(readFileSync(new URL('../ui/songs/band-afrobeat.json', import.meta.url), 'utf8')));
  const { tracks, sections } = s, many = tracks.length;
  while (tracks.length < 32) tracks.push({ ...O.clone(tracks[tracks.length % many]), name: 'T' + tracks.length });
  for (const sc of s.scenes) while (sc.pats.length < 32) sc.pats.push(sc.pats[sc.pats.length % many]);
  while (sections.length < 64) sections.push(O.clone(sections[sections.length % 4]));
  return S.readSong(s);
}
/** how often a pattern or a section has been read */ let reads = 0;
/** THING, the same but for its field KEY, which says when it is read */
const heard = (thing, key) => { const value = thing[key]; return Object.defineProperty({ ...thing }, key, { enumerable: true, get() { ++reads; return value; } }); };
function open(watched) {
  D.load(large());
  if (watched) {
    const s = M.song;
    M.song = { ...s, tracks: s.tracks.map(t => ({ ...t, patterns: t.patterns.map(p => heard(p, 'notes')) })), sections: s.sections.map(x => heard(x, 'bars')) };
    D.sync();
  }
  D.clearHistory(); H.wait(200); reads = 0;
}
const turn = (value, merge = 'turn') => C.exec('track.level', { t: 2, value }, { merge });
const quick = (work, times) => { const l = []; for (let i = 0; i < times; ++i) { const t = process.hrtime.bigint(); work(i); l.push(Number(process.hrtime.bigint() - t) / 1e6); } return l.sort((a, b) => a - b)[times >> 1]; };

{ // ---- a fader
  open(true); turn(1); H.wait(100); reads = 0;
  const { diff, clone } = O; let diffs = 0, copied = 0;
  O.diff = (...a) => { ++diffs; return diff(...a); };
  O.clone = x => { const y = clone(x); copied += JSON.stringify(y)?.length || 0; return y; };
  for (let i = 0; i < 50; ++i) turn(20 + i);
  Object.assign(O, { diff, clone });
  assert.equal(reads, 0, 'a value of a fader has read patterns or sections');
  assert.equal(diffs, 0, 'a value of a fader has compared songs');
  assert.ok(copied < 50 * 400, `a value of a fader has copied ${copied / 50} letters`);
  H.wait(100);
  assert.equal(reads, 0, 'telling the engine of a fader has read patterns or sections');
  say('a value of a fader reads no pattern and no section, compares nothing, and copies itself alone');
}
{ // ---- 200 values, and Undo
  open(false);
  const before = M.song, was = JSON.stringify(before);
  for (let i = 0; i < 200; ++i) turn(i % 100 + 1);
  const after = JSON.stringify(M.song), step = D.history.at(-1);
  assert.equal(D.history.length, 1); assert.deepEqual([step.ops.length, step.inv.length], [1, 1], 'one operation forward and one back');
  for (const key of ['scenes', 'sections', 'mix']) assert.equal(M.song[key], before[key], key + ' is another object');
  M.song.tracks.forEach((t, i) => { if (i !== 2) assert.equal(t, before.tracks[i], 'another track is another object'); });
  D.undo(); assert.equal(JSON.stringify(M.song), was); D.redo(); assert.equal(JSON.stringify(M.song), after); D.undo();
  assert.equal(M.song.tracks[5], before.tracks[5], 'and so it stays after Undo');
  const ms = quick(i => turn(i % 90 + 5), 200);
  assert.ok(ms < 0.3, `a value takes ${ms.toFixed(3)} ms`);
  say(`200 values are one operation forward and one back. A value: ${ms.toFixed(3)} ms (budget 0.3)`);
}
{ // ---- a gesture of any kind comes back whole
  open(false);
  let seed = 11; const r = n => (seed = seed * 16807 % 2147483647) % n, { noted } = D;
  const places = [['tracks', 1, 'level'], ['tracks', 1], ['tracks', 2, 'pan'], ['name'], ['tracks', 2, 'patterns', 0, 'notes'], ['bpm']];
  const value = p => p.length === 2 ? { ...M.song.tracks[1], level: r(100) } : p[4] === 'notes' ? M.song.tracks[2].patterns[0].notes.slice(r(3)) : p[0] === 'name' ? 'N' + r(9) : p[0] === 'bpm' ? 60 + r(90) : r(100);
  const forget = (why, ops, recorded) => { if (why === 'user' && !r(6)) noted.add(recorded[0]); };
  D.listeners.push(forget);
  for (let k = 0; k < 300; ++k) {
    const was = JSON.stringify(M.song), n = D.history.length, set = Array.from({ length: 1 + r(3) }, () => places[r(places.length)]);
    for (let i = 0; i < 12; ++i) D.dispatch((r(5) ? set : [places[r(places.length)]]).map(p => O.set(p, value(p))), { label: 'G', merge: 'g' + k });
    const now = JSON.stringify(M.song);
    assert.equal(D.history.length, n + 1, D.errors.at(-1) + ' ' + JSON.stringify(set));
    D.undo(); assert.equal(JSON.stringify(M.song), was, 'undone'); D.redo(); assert.equal(JSON.stringify(M.song), now, 'done again');
    if (r(2)) D.undo(); if (n > 50) D.clearHistory();
  }
  D.listeners.splice(D.listeners.indexOf(forget), 1);
  say('300 gestures of several places at once: undone and done again they are the same songs');
}
{ // ---- a note in a pattern of 1,000
  let read = 0;
  const note = (s, n) => Object.defineProperty({ n, v: 100, l: 1 }, 's', { enumerable: true, get() { ++read; return s; } });
  const was = Array.from({ length: 1000 }, (_, i) => note(i % 250, 30 + (i / 250 | 0) * 2 + i % 2)), now = was.slice();
  now[500] = { s: 7, n: 90, v: 100, l: 1 };
  E.overlaps(was, now, 0);
  assert.ok(read <= 1000, `one dragged note of 1,000 has read the places of the others ${read} times`);
  assert.equal(E.overlaps(was, was.slice(), 0).cut.length, 0);
  const { desk } = require('../tools/compose/desk.cjs'), d = await desk(), G = d.grid;
  await d.C.run('song.init'); d.U.t = 2; d.run('track.select', { t: 2 });
  d.run('note.add', { notes: Array.from({ length: 60 }, (_, i) => ({ s: i % 16, n: 48 + (i / 16 | 0) * 5, l: 1 })) }); G.anew(); G.see(48);
  const { overlaps } = E; let asked = 0; E.overlaps = (...a) => { ++asked; return overlaps(...a); };
  const p = G.at(3, 48), at = x => ({ x: p.x + x, y: p.y, shiftKey: false, altKey: false, metaKey: false, ctrlKey: false });
  G.down(at(0)); G.move(at(G.step)); asked = 0; const shown = G.now().notes;
  for (let i = 0; i < 40; ++i) G.move(at(G.step + i % 5 * 0.1));
  assert.equal(asked, 0, 'a hand that stays within a step has worked something out'); assert.equal(G.now().notes, shown);
  G.move(at(2 * G.step)); assert.equal(asked, 1); G.up(at(2 * G.step)); E.overlaps = overlaps;
  say('a dragged note looks at each other note once at most, and does nothing while its place is the same');
}
{
  // Only a frozen set of knobs may reuse a successful check for the same Lab.
  const p = [50], slot = { type: 'FUZZLAB', p };
  const check = () => M.songInputError({ v: 5, tracks: [{ inserts: [slot] }] });
  assert(!check());
  p[0] = 101;
  assert.match(check(), /Lab settings/);
  p[0] = 50;
  Object.freeze(p);
  const cost = M.labCost;
  /** @type {string[]} */
  const calls = [];
  M.labCost = (/** @type {[string, number[]]} */ ...args) => { calls.push(args[0]); return cost(...args); };
  try {
    assert(!check());
    assert(!check());
    slot.type = 'DELAYLAB';
    assert(!check());
    assert.deepEqual(calls, ['FUZZLAB', 'DELAYLAB']);
  } finally { M.labCost = cost; }
}
{
  window.S88_FROZEN = false;
  const sample = M.initSong(3);
  sample.tracks[0].inserts = ['FUZZLAB', 'MODLAB', 'DELAYLAB'].map(type => M.insert({ type }));
  D.load(sample);
  const cost = M.labCost;
  let priced = 0;
  M.labCost = (/** @type {[string, number[]]} */ ...args) => { ++priced; return cost(...args); };
  try {
    turn(10);
    priced = 0;
    for (let k = 1; k <= 5; ++k) turn(10 + k);
    assert.equal(M.song.tracks[2].level, 15);
    assert.equal(priced, 0, 'unchanged Labs in the shipped app');
  } finally {
    M.labCost = cost;
    window.S88_FROZEN = true;
  }
}
{ // ---- the song kept in the browser
  const { localStorage, local, disk, stats, indexedDB } = stores();
  const { stringify } = JSON, waiting = [];
  Object.assign(globalThis, { localStorage });
  window.requestIdleCallback = globalThis.requestIdleCallback = f => { waiting.push(f); };
  require('../ui/kept-song.js'); const K = window.S88KeptSong;
  const small = S.readSong(JSON.parse(readFileSync(new URL('../ui/songs/band-afrobeat.json', import.meta.url), 'utf8')));
  const key = 's88_daw_song';
  const stored = () => [...local].filter(([k]) => k.startsWith(key + ':')).map(([, v]) => v);
  function largeText() {
    const record = disk.get(key);
    assert.ok(record && typeof record === 'object' && 'text' in record);
    return record.text;
  }
  await K.put(small);
  assert.deepEqual(stored(), [stringify(small)]);
  open(false);
  // A large song goes to IndexedDB. A failed write must leave the last save.
  assert(stringify(M.song).length > 1000000);
  Reflect.set(globalThis, 'indexedDB', { open() { throw Error('no space'); } });
  assert.equal(await K.put(D.own()), null);
  assert.deepEqual(stored(), [stringify(small)], 'the last save is still there');
  Reflect.set(globalThis, 'indexedDB', indexedDB);
  const saving = K.put(D.own());
  assert.deepEqual(stored(), [stringify(small)], 'the last save survives until commit');
  await saving;
  assert.deepEqual(stored(), []);
  assert.equal(largeText(), stringify(M.song), 'the text is the song');
  let letters = 0; JSON.stringify = (...a) => { const t = stringify(...a); letters += t?.length || 0; return t; };
  stats.writes = 0; await K.put(D.own()); assert.deepEqual([stats.writes, letters], [0, 0], 'nothing has changed, and something was done');
  turn(77); letters = 0; await K.put(D.own()); const one = letters; letters = 0; K.putSnapshot(D.own());
  JSON.stringify = stringify;
  assert.equal(stats.writes, 1); assert.equal(largeText(), stringify(M.song));
  assert.deepEqual(await K.get(), JSON.parse(stringify(M.song)));
  assert.ok(one < 2 * stringify(M.song.tracks[2]).length + 20000, `one value has made ${one} letters of text`);
  assert.equal(letters, 0, 'the backup has made the text again');
  say(`after one value ${one} of ${stringify(M.song).length} letters are written anew, and none when nothing changed`);
}
assert.deepEqual(H.errors, []);
process.exit(0);
