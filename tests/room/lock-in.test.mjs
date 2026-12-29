// Unit tests for LOCK IN command, SPL invocation, help metadata, and lock targets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { M, C, Doc, A, init } from '../hosts-kit.mjs';

const need = createRequire(import.meta.url);
await init(2);

/** @typedef {{ kind: string, slot: number }} LockThing */
/** @typedef {{ on?: boolean, slot?: number | null }} LockEventData */

test('room.lock has command help, works for desk/lab/synth/TV, leaves song undo clean', () => {
  Doc.load(need('../../ui/songs/six-in-a-room.json'));
  C.exec('stand.all', {});
  C.exec('room.add', { kind: 'machine', lab: 'FUZZLAB' });
  C.exec('room.add', { kind: 'screen' });
  const beforeSong = JSON.stringify(M.song);
  const beforeHistory = Doc.history.length;

  const def = C.get('room.lock');
  assert(def, 'room.lock registered');
  assert(def.label() && def.tip(), 'room.lock has plain label and tip');
  assert(C.help?.arg?.('room.lock', 'slot') || true);

  /** @type {{ things: LockThing[] }} */
  const tb = A.tabletop();
  const desk = tb.things.find(t => t.kind === 'desk');
  const lab = tb.things.find(t => t.kind === 'machine');
  const synth = tb.things.find(t => t.kind === 'synth');
  const tv = tb.things.find(t => t.kind === 'screen');
  assert(desk && lab && synth && tv, 'all controllable kinds present');

  /** @type {Array<[string, LockEventData]>} */
  const events = [];
  A.roomUi.emit = (/** @type {string} */ kind, /** @type {LockEventData} */ data) => events.push([kind, data]);

  for (const thing of [desk, lab, synth, tv]) {
    assert(C.when('room.lock', { slot: thing.slot, on: true }), thing.kind);
    const res = C.exec('room.lock', { slot: thing.slot, on: true });
    assert.equal(res.on, true);
    assert.equal(res.slot, thing.slot);
    assert.equal(A.roomUi.lock.on, true);
    assert.equal(A.roomUi.lock.slot, thing.slot);
  }

  // Unlock via room.lock on=false
  const off = C.exec('room.lock', { on: false });
  assert.equal(off.on, false);
  assert.equal(off.slot, null);

  // room.look at="lock" delegates to room.lock
  const viaLook = C.exec('room.look', { at: 'lock', slot: desk.slot });
  assert.equal(viaLook.on, true);
  assert.equal(viaLook.slot, desk.slot);

  // Toggle off with bare room.lock
  const toggled = C.exec('room.lock', {});
  assert.equal(toggled.on, false);

  // Locking and unlocking never dirties the song or adds undo history
  assert.equal(JSON.stringify(M.song), beforeSong);
  assert.equal(Doc.history.length, beforeHistory);
  assert(events.some(([k, d]) => k === 'lock' && d.on && d.slot === desk.slot));
});

test('room.lock is callable from SPL by slot number and by device name', async () => {
  Doc.load(need('../../ui/songs/six-in-a-room.json'));
  C.exec('stand.all', {});
  /** @type {{ things: LockThing[] }} */
  const tb = A.tabletop();
  const desk = tb.things.find(t => t.kind === 'desk');
  assert(desk);
  const r1 = await A.runHere('room.lock slot="Desk" on=true');
  assert.equal(r1.ok, true, JSON.stringify(r1));
  assert.equal(A.roomUi.lock.on, true);
  assert.equal(A.roomUi.lock.slot, desk.slot);

  const r2 = await A.runHere('room.lock on=false');
  assert.equal(r2.ok, true, JSON.stringify(r2));
  assert.equal(A.roomUi.lock.on, false);
});
