// Stage (b): Tracks <-> Room bidirectional sync tests
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { room } from './room/machine.mjs';

const m = await room();
const { M, C, A, Doc, O, T, w } = m;
const Hosts = w.S88Hosts;
const patches = JSON.parse(fs.readFileSync('ui/presets/patches.json', 'utf8'));
const gmRoom = JSON.parse(fs.readFileSync('ui/table/gm-room.json', 'utf8')).things;

const roomTrack = () => M.song.tracks.findIndex(tr => tr.host?.id === T.ID);

test('zero cost when the Room was never opened', async () => {
  m.load(m.blank);
  assert.equal(roomTrack(), -1);
  await m.did('track.add', { mode: 0 });
  await m.did('track.add', { mode: 3 });
  await m.did('sound.gm', { value: 56 });
  await m.did('track.remove', { t: M.song.tracks.length - 1 });
  assert.equal(roomTrack(), -1, 'Room stays absent when never opened');
});

test('all 128 GM programs seat to their real Room body (or speaker for GM synths without rack)', () => {
  for (let p = 0; p < 128; p++) {
    const patch = w.S88GmTable.patch(p, { patches });
    const tr = M.newTrack(0, { mode: 1, patch });
    const s = { ...M.song, tracks: [tr] };
    const got = T.stands.bodyOf(s, 0);
    const want = gmRoom[p] === 'synth' ? 'speaker' : gmRoom[p];
    assert.equal(got, want, `GM ${p} (${patch.name})`);
  }
});

test('track.add and track.remove sync bidirectionally with the Room in one undo', async () => {
  m.load(m.blank);
  await m.did('stand.all');
  assert(roomTrack() >= 0);
  const beforeAdd = m.song();
  const count0 = m.table().things.length;

  const rAdd = await m.did('track.add', { mode: 0, name: 'Lead' });
  assert(rAdd.ok, rAdd.why);
  assert.equal(rAdd.steps, 1);
  const tNew = M.song.tracks.length - 1;
  const seated = A.standOf(tNew);
  assert(seated, 'new track has a place in the Room');
  assert.equal(m.table().things.length, count0 + 1);
  assert.equal(T.at(m.table(), seated.slot).kind, 'speaker');

  Doc.undo();
  assert.equal(m.song(), beforeAdd, 'one undo removes both track and Room thing');
  Doc.redo();
  assert(A.standOf(tNew), 'redo restores both');

  const beforeRemove = m.song();
  const slotToRemove = A.standOf(tNew).slot;
  const rRm = await m.did('track.remove', { t: tNew });
  assert(rRm.ok, rRm.why);
  assert.equal(T.at(m.table(), slotToRemove), null, 'removing track removes its Room body');
  Doc.undo();
  assert.equal(m.song(), beforeRemove, 'one undo restores both');
});

test('room.add of sounding things creates a track; room.take removes it; physical things stay Room-only', async () => {
  m.load(m.blank);
  await m.did('stand.all');
  const tracks0 = M.song.tracks.length;

  // Sounding instrument -> creates track with editable pattern
  const rInst = await m.did('room.add', { kind: 'marimba', x: -120, y: 80 });
  assert(rInst.ok, rInst.why);
  assert.equal(M.song.tracks.length, tracks0 + 1);
  const tMarimba = M.song.tracks.length - 1;
  assert.equal(M.song.tracks[tMarimba].host?.id, 'stand');
  assert(M.song.tracks[tMarimba].patterns.length >= 1, 'editable pattern present');
  const marimbaSlot = A.standOf(tMarimba).slot;
  assert.equal(T.at(m.table(), marimbaSlot).kind, 'marimba');

  // Purely physical Room thing -> no track created
  const rPhys = await m.did('room.add', { kind: 'baffle', x: 220, y: 120 });
  assert(rPhys.ok, rPhys.why);
  assert.equal(M.song.tracks.length, tracks0 + 1, 'baffle does not create an Arrange track');

  // Removing the marimba in Room removes its track in Arrange
  const beforeTake = m.song();
  const rTake = await m.did('room.take', { slot: marimbaSlot });
  assert(rTake.ok, rTake.why);
  assert.equal(M.song.tracks.length, tracks0);
  Doc.undo();
  assert.equal(m.song(), beforeTake, 'one undo restores marimba and track');
});

test('changing instrument, model, or settings in Arrange updates Room in place; Room knobs update Arrange', async () => {
  m.load(m.blank);
  await m.did('stand.all');
  const t = 1;
  const orig = A.standOf(t);
  assert(orig, 'track 0 is seated');
  const origThing = T.at(m.table(), orig.slot);
  const pos0 = [origThing.x, origThing.y, origThing.turn];

  // Change track 0 to GM Trumpet (56) -> replaces in place at same slot & position
  A.selectTrack(t);
  const rTrumpet = await m.did('sound.put', { sound: { patch: w.S88GmTable.patch(56, { patches }) } });
  assert(rTrumpet.ok, rTrumpet.why);
  const afterTrumpet = A.standOf(t);
  assert.equal(afterTrumpet.slot, orig.slot, 'same slot preserved');
  const thing1 = T.at(m.table(), orig.slot);
  assert.equal(thing1.kind, 'trumpet');
  assert.deepEqual([thing1.x, thing1.y], pos0.slice(0, 2), 'updated in place');
  assert.equal(thing1.turn, T.kind('trumpet').faces ?? 0, 'and looks the way it is played');

  // Stand host exposes real Room dials to Arrange and writes them back
  const params = Hosts.params(M.song, t);
  assert(params.length > 0, 'standing Room body exposes dials to Arrange');
  const firstDial = params[0];
  const setRes = Hosts.setOps(M.song, t, firstDial.key, 77);
  assert(setRes.ops.length > 0);
  Doc.dispatch(setRes.ops, { label: 'Arrange dial' });
  assert.equal(T.value(T.at(m.table(), orig.slot), firstDial.key), 77, 'Arrange slider updates Room dial');

  // Turning knob in Room updates Arrange params live
  const rKnob = await m.did('room.set', { slot: orig.slot, key: firstDial.key, value: 33 });
  assert(rKnob.ok, rKnob.why);
  assert.equal(Hosts.params(M.song, t).find(p => p.key === firstDial.key).value, 33, 'Room dial updates Arrange slider');

  // Switch from the trumpet to the trombone in place
  const rTrombone = await m.did('sound.put', { sound: { patch: w.S88GmTable.patch(57, { patches }) } });
  assert(rTrombone.ok, rTrombone.why);
  assert.equal(T.at(m.table(), orig.slot).kind, 'trombone');
  assert.equal(A.standOf(t).slot, orig.slot);

  // Switch instrument to GM Cello (42) in place
  const rCello = await m.did('sound.put', { sound: { patch: w.S88GmTable.patch(42, { patches }) } });
  assert(rCello.ok, rCello.why);
  assert.equal(T.at(m.table(), orig.slot).kind, 'cello');
  assert.equal(A.standOf(t).slot, orig.slot);

  // Switch to custom synth patch -> becomes speaker in place, and track.level <-> speaker LEVEL sync
  const rInit = await m.did('sound.init', {});
  assert(rInit.ok, rInit.why);
  assert.equal(T.at(m.table(), orig.slot).kind, 'speaker');
  assert.equal(M.song.tracks[t].stands, orig.slot);
  await m.did('track.level', { t, value: 60 });
  assert.equal(T.value(T.at(m.table(), orig.slot), 'LEVEL'), 30);
  await m.did('room.set', { slot: orig.slot, key: 'LEVEL', value: 40 });
  assert.equal(M.song.tracks[t].level, 80);
});

test('24-track song opens the Room cleanly and fast within MOST_THINGS=64', async () => {
  const s = M.initSong(1);
  const progs = [0, 7, 11, 12, 19, 21, 24, 29, 32, 33, 40, 42, 46, 47, 52, 56, 57, 60, 65, 71, 73, 104, 107, 114];
  s.tracks = progs.map((p, i) => M.newTrack(i, {
    name: `T${i + 1}`,
    mode: 1,
    level: 80,
    patch: w.S88GmTable.patch(p, { patches }),
  }));
  s.scenes[0].pats = s.tracks.map(() => 0);
  m.load(JSON.stringify(s));
  const before = m.song();

  const t0 = Date.now();
  const res = await m.did('stand.all');
  const elapsed = Date.now() - t0;
  assert(res.ok, res.why || res.threw);
  assert(elapsed < 500, `stand.all for 24 tracks should be fast (took ${Math.round(elapsed)}ms)`);

  const tbl = m.table();
  assert(tbl.things.length <= T.MOST, `within MOST_THINGS (${T.MOST})`);
  const seated = M.song.tracks.slice(0, 24).map((_, i) => A.standOf(i)).filter(Boolean);
  assert.equal(seated.length, 24, 'all 24 tracks seated in the Room');
  assert.equal(new Set(seated.map(x => x.slot)).size, 24, 'every track has its own slot');
  assert.deepEqual(w.S88Schema.validate(M.song), []);

  Doc.undo();
  assert.equal(m.song(), before, 'one undo restores all 24 tracks');
});

const Op = w.S88Ops;
test('a track that sings stands in the Room as a person, not a loudspeaker', async () => {
  /** @param {object} o */
  const sings = o => M.patch({ name: 'Sings', ops: [M.op({ type: 'VOICE', env: { a: 1, d: 0, s: 100, r: 50 }, ...o })] });
  /** @param {object} patch */
  const body = patch => T.stands.bodyOf({ ...M.song, tracks: [M.newTrack(0, { mode: 1, patch })] }, 0);
  const want = ['singer', 'singer', 'singer', 'baritone', 'baritone', 'baritone'];
  want.forEach((kind, i) => assert.equal(body(sings(M.singerRest(i))), kind, M.SINGERS[i].name));
  assert.equal(body(sings({ ...M.singerRest(0), choir: 8 })), 'choristers');
  const under = sings({ ...M.singerRest(0), choir: 4 });
  under.ops[1] = M.op({ type: 'OSC', level: 35 });
  assert.equal(body(under), 'choristers', 'a tone under them');
  m.load(m.blank);
  for (const i of [5, 3]) await m.did('track.add', { mode: 0, name: M.SINGERS[i].name });
  const at = [M.song.tracks.length - 2, M.song.tracks.length - 1];
  Doc.dispatch(at.map((t, k) => Op.set(['tracks', t, 'patch'], sings(M.singerRest([5, 3][k])))));
  const r = await m.did('stand.all');
  assert(r.ok, r.why);
  for (const t of at) {
    const seat = A.standOf(t);
    assert.equal(T.at(m.table(), seat.slot).kind, 'baritone');
    assert.equal(seat.name, M.SINGERS[[5,3][at.indexOf(t)] ?? 0].name);
    assert(Math.abs(T.at(m.table(), seat.slot).turn - 90) <= 20, 'and is turned to the listener from where it stands');
    assert.equal(M.song.tracks[t].stands, seat.slot, 'the person is this track');
    assert.equal(M.singerOf(M.song.tracks[t].patch).singer, [5, 3][at.indexOf(t)], 'and keeps its voice');
  }
  // Changing card inside the same acoustic body also changes the figure and label.
  const slot = A.standOf(at[0]).slot;
  Doc.dispatch([Op.set(['tracks', at[0], 'patch'], sings(M.singerRest(4)))]);
  assert.equal(A.standOf(at[0]).slot, slot);
  assert.equal(A.standOf(at[0]).name, 'Baritone');
  assert.equal(T.stands.figure(slot), 4);
  // Another voice on the same track: another person in the same place.
  Doc.dispatch([Op.set(['tracks', at[0], 'patch'], sings(M.singerRest(0)))]);
  assert.equal(T.at(m.table(), A.standOf(at[0]).slot).kind, 'singer');
});
