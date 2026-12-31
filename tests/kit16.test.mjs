// A drum kit of 8 to 16 pads in the song and its commands: which pad a note plays (ui/model.js M.padOf, the engine's
// Model.h Track::padOf, tests/s88kit16.cpp), the schema, a song written as SPL and read back, and the commands on the
// pads past the eighth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { H } from './hosts-kit.mjs';
await H.ready;
const w = window, { S88: M, S88Edits: E, S88Doc: Doc, S88C: C, S88Schema: S, S88Ops: O } = w;
const kit = n => Array.from({ length: n }, (_, k) => M.patch({ name: 'VOICE ' + (k + 1), note: 36 + k }));
const plain = x => JSON.parse(JSON.stringify(x));
const T = M.song.tracks.findIndex(t => t.mode === 3), at = ['tracks', T], tr = () => M.song.tracks[T];
/** the song's drum track with a kit of n pads, a hit on its first pad, its ninth and its last */
const fresh = n => {
  const steps = Array.from({ length: n }, (_, k) => k === n - 1 ? 12 : 0);
  const ops = [O.replaceSound(at.concat('kit'), kit(n)), O.set(at.concat('padMute'), 0), O.set(at.concat('padSolo'), 0), O.set(at.concat('patterns', 0, 'padSteps'), steps),
    O.set(at.concat('patterns', 0, 'notes'), [0, 8, n - 1].map((p, i) => M.note({ s: i * 4, n: p, l: 1, v: 100 })))];
  assert.ok(Doc.dispatch(ops, { label: 'A KIT' }));
  assert.deepEqual([...S.validate(M.song)], []);
};

test('which pad a note plays', () => {
  const t = n => ({ kit: Array(n).fill({}) });
  assert.deepEqual([4, 8, 11, 16, 20].map(n => M.padsOf(t(n))), [8, 8, 11, 16, 16]); assert.equal(M.padsOf(null), 8);
  assert.equal(M.padsOf({ kit: Array(8).fill({}), sounds: [{ kit: Array(12).fill({}) }] }), 12, 'the longest of its kits');
  assert.deepEqual([0, 8, 15, 16, 36].map(n => M.padOf(t(16), n)), [0, 8, 15, 0, 4]); assert.deepEqual([0, 8, 15, 36].map(n => M.padOf(t(8), n)), [0, 0, 7, 4]);
  assert.deepEqual([36, 44, 51, 52, 35].map(n => M.padOfKey(t(16), n)), [0, 8, 15, 0, 15]); assert.deepEqual([36, 43, 44].map(n => M.padOfKey(t(8), n)), [0, 7, 0]);
  assert.equal(M.padOfKey(t(11), 47), 0);
});
test('a kit of 16 is a song, and comes back from its SPL', async () => {
  fresh(16); assert.ok(Doc.dispatch([O.set(at.concat('padMute'), 0x8100), O.set(at.concat('padSolo'), 0x4001), O.set(['scenes', 0, 'padMute'], M.song.tracks.map((_, i) => i === T ? 0x8000 : 0))], { label: 'MUTES' }));
  assert.deepEqual([...S.validate(M.song)], []);
  const moved = S.readSong(plain(M.song)); assert.equal(moved.tracks[T].kit.length, 16); assert.equal(moved.tracks[T].padMute, 0x8100); assert.equal(moved.tracks[T].padSolo, 0x4001);
  const X = w.S88SongSpl; let data = null;
  const r = await w.S88Spl.run(X.write(M.song), { song: () => M.song, here: () => ({}), has: () => true, check: () => [], whyNot: () => '', lib: () => null, exec: (c, q) => { if (c === 'song.put') data = q.value; return true; } });
  assert.ok(r.ok, r.error); const song = S.readSong(w.S88SongSpl.build(data)); assert.deepEqual([...S.validate(song)], []);
  const back = song.tracks[T], was = tr();
  assert.deepEqual(back.kit.map(p => [p.name, p.note]), was.kit.map(p => [p.name, p.note])); assert.equal(back.kit.length, 16);
  assert.deepEqual([back.padMute, back.padSolo], [0x8100, 0x4001]); assert.equal(song.scenes[0].padMute[T], 0x8000);
  assert.equal(back.patterns[0].padSteps[15], 12); assert.deepEqual(plain(back.patterns[0].notes.map(n => [n.s, n.n])), [[0, 0], [4, 8], [8, 15]]);
});
test('the commands reach every pad of the kit, and no further', () => {
  for (const n of [8, 11, 16]) {
    fresh(n); const last = n - 1;
    assert.equal(C.exec('pad.mute', { t: T, pad: last }), true); assert.equal(tr().padMute, 1 << last); assert.equal(E.livePads(tr()), 1 << last);
    assert.notEqual(C.exec('pad.mute', { t: T, pad: n }), true, 'no pad ' + (n + 1));
    assert.equal(C.exec('pad.mute', { t: T, pad: last }), true); assert.equal(C.exec('pad.solo', { t: T, pad: last }), true); assert.equal(E.livePads(tr()), (1 << last) - 1, 'the others are silent');
    assert.equal(C.exec('pad.solo', { t: T, pad: last }), true); assert.equal(tr().padSolo, 0);
    assert.equal(C.exec('drum.length', { t: T, pad: last, value: 7 }), true); assert.equal(tr().patterns[0].padSteps.length, n); assert.equal(E.padLength(tr().patterns[0], last), 7);
    assert.deepEqual([...S.validate(M.song)], []);
  }
});
test('the destinations: a lane for every pad', () => {
  const ids = M.DESTS.map(d => d.id), pad = k => ids.filter(x => x.startsWith('PAD ' + k + ' ')).sort();
  for (let k = 1; k <= 16; ++k) assert.deepEqual(pad(k).map(x => x.replace(/^PAD \d+ /, '')), ['DECAY', 'DEPTH', 'LEVEL', 'MUTE', 'PAN', 'SEND A', 'SEND B', 'SEND C', 'SNAP', 'TONE', 'TUNE'], 'pad ' + k);
  assert.equal(ids.indexOf('PAD 9 MUTE'), ids.indexOf('RACK 12') + 1, 'appended: the ones before keep their places');
  const own = ids.map((x, i) => (/^PAD (9|1\d) /.test(x) ? i : -1)).filter(i => i >= 0); assert.equal(own.length, 88);
  assert.equal(ids[own[79]], 'PAD 16 DECAY');
  assert.equal(ids[own.at(-1)], 'PAD 16 DEPTH');
});
