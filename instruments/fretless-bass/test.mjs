import test from 'node:test';
import assert from 'node:assert/strict';
import { geometry, gap } from '../../tests/instruments/clearance.mjs';

test('the leather finger stays against its guide on every course', () => {
  const {s,pose} = geometry('fretless-bass');
  for (const {note} of s.voices) for (const stroke of [0,.5,1]) {
    const meshes = pose({told:[note,stroke]});
    const finger = meshes.find(m => m.q.motion?.vector != null);
    const guide = meshes.find(m => m.q.piece === finger.q.piece && m.q.size && !m.q.holder);
    assert(gap(finger,guide,1) < .001);
  }
});
