// Stage (e) tests: Machine Builder replaces Fourth Hand, ports all mechanisms & all Room clockwork machines,
// opens/edits/saves/places machines in the Room cleanly in one undo step, with no old copy left.
import test from 'node:test';
import assert from 'node:assert/strict';
import { room } from './room/machine.mjs';

const m = await room();
const { M, C, Doc: doc, T, w } = m;
const F = w.S88MachineBuilder;
const P = w.S88MachinePlate;
const Store = w.S88LabStore;
const Hosts = w.S88Hosts;
const Schema = w.S88Schema;

function fresh() {
  C.exec('song.init', {}, { confirmed: true });
}

test('No old Fourth Hand globals, lab, host, or commands remain', () => {
  fresh();
  assert.equal(w.S88Fourth, undefined);
  assert.equal(w.S88FourthPlate, undefined);
  assert.equal(w.S88FourthPlayer, undefined);
  assert.equal(C.get('fourth.use'), undefined);
  assert.equal(C.get('fourth.keep'), undefined);
  assert.equal(Hosts.get('fourth'), null);
  assert.equal(Store.get('fourth'), undefined);
  assert.ok(C.get('builder.use'));
  assert.ok(C.get('builder.open'));
  assert.ok(C.get('builder.save'));
  assert.ok(C.get('builder.toRoom'));
  assert.ok(Hosts.get('builder'));
  assert.ok(Store.get('builder'));
});

test('All 11 mechanisms and all 18 Room clockwork machines fit the plate, are driven, and expand', () => {
  fresh();
  assert.equal(F.CLOCKWORK.length, 18);
  assert.equal(F.START.length, 29);
  for (const entry of F.START) {
    assert.ok(C.when('builder.use', { value: entry.id }), `can use ${entry.id}`);
    C.exec('builder.use', { value: entry.id });
    const s = Store.state('builder');
    const V = F.plate(s);
    for (const part of s.parts) {
      assert.equal(P.room(s, part.id), null, `${entry.id} part ${part.id} has no clash`);
      const v = V.parts.get(part.id);
      assert.ok(v && V.arbors[v.arbor].rate, `${entry.id} part ${part.id} is driven`);
    }
    assert.ok(Number.isFinite(F.bars(s)), `${entry.id} has finite bars`);
    assert.deepEqual(Schema.validate(M.song), [], `${entry.id} schema valid`);
  }
  C.exec('builder.use', { value: 'geneva' });
  C.exec('builder.keep', {});
  const expanded = Hosts.expand(M.song);
  assert.ok(expanded.tracks.some(tr => (tr.inserts || []).some(i => i.fourth)), 'expanded song feeds clockwork engine');
});

test('Open a Room clockwork machine into Machine Builder, edit parts, save, and put back into Room in 1 undo', () => {
  fresh();
  // Add a pegwheel to the Room with custom pins
  C.exec('room.add', { kind: 'pegwheel' });
  const rt = T.stands.room(M.song);
  assert.ok(rt >= 0);
  const tbl = T.stands.read(M.song);
  const peg = tbl.things.find(x => x.kind === 'pegwheel');
  assert.ok(peg, 'pegwheel is in Room');
  C.exec('room.pin', { slot: peg.slot, step: 0, high: 90 });
  C.exec('room.pin', { slot: peg.slot, step: 6, high: 70 });

  // Open the Room pegwheel into Machine Builder
  assert.ok(C.when('builder.open', { slot: peg.slot }));
  C.exec('builder.open', { slot: peg.slot });
  const st = Store.state('builder');
  assert.equal(st.roomSlot, peg.slot);
  assert.equal(st.roomKind, 'pegwheel');
  const hammer = st.parts.find(p => p.kind === 'hammer');
  assert.ok(hammer, 'opened pegwheel has hammer part');
  assert.ok(hammer.notes.some(n => n.s === 0) && hammer.notes.some(n => n.s === 6), 'pins imported into hammer steps');

  // Edit it: change sound to bell, save it, and send back to Room
  C.exec('builder.sound', { part: hammer.id, value: 'bell' });
  C.exec('builder.save', { name: 'Room Bell Wheel' });
  assert.ok(Store.state('builder').saved['room-bell-wheel']);

  const physical = T.at(T.stands.read(M.song),peg.slot);
  const beforeToRoom = JSON.stringify(M.song);
  C.exec('builder.toRoom', {});
  assert.deepEqual(Schema.validate(M.song), []);
  const bt = M.song.tracks.find(tr => tr.host?.id === 'builder');
  assert.ok(bt, 'builder track created in song');
  assert.ok(bt.stands >= 0, 'builder track stands in Room');
  const afterTbl = T.stands.read(M.song);
  const standing = T.at(afterTbl, bt.stands);
  assert.ok(standing, 'standing body exists at builder track slot');
  assert.notEqual(bt.stands, peg.slot, 'conversion places a new copy');
  assert.deepEqual(T.at(afterTbl, peg.slot), physical, 'the physical original stays intact');

  // Reopen the builder track from its Room slot
  C.exec('builder.use', { value: 'empty' });
  assert.equal(Store.state('builder').parts.length, 0);
  C.exec('builder.open', { slot: bt.stands });
  assert.equal(Store.state('builder').parts.find(p => p.kind === 'hammer').what, 'bell', 'reopened builder track preserves edits');

  // Undo open, undo use, undo toRoom restores pre-toRoom song cleanly
  doc.undo();
  doc.undo();
  doc.undo();
  assert.deepEqual(JSON.parse(JSON.stringify(M.song)), JSON.parse(beforeToRoom));
});
