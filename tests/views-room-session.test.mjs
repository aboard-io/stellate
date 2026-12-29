// Stage (d): Room Session Sheet commands, section editing, loop switching, and recording into a new section
import test from 'node:test';
import assert from 'node:assert/strict';
import { room } from './room/machine.mjs';

const m = await room();
const { M, C, A, Doc, w } = m;
const Schema = w.S88Schema;

test('sessionState projects sections in order and loops for every seated player', async () => {
  m.load(m.blank);
  await m.did('stand.all');
  const st = A.sessionState(M.song, 0);
  assert.equal(st.sections.length, M.song.sections.length);
  assert.equal(st.sections[0].playing, true);
  assert(st.players.length >= 2, 'shows players standing in the Room');
  for (const pl of st.players) {
    assert(pl.slot >= 0, `player ${pl.name} has a Room slot`);
    assert(pl.patterns.length >= 1, `player ${pl.name} has loop patterns`);
  }
});

test('session sheet can add, copy, name, and reorder sections with one undo each', async () => {
  m.load(m.blank);
  await m.did('stand.all');
  assert.equal(M.song.sections.length, 1);

  // Name first section
  let r = await m.did('session.name', { k: 0, value: 'INTRO' });
  assert(r.ok, r.why);
  assert.equal(A.sessionState(M.song, 0).sections[0].name, 'INTRO');

  // Add a section and name it
  r = await m.did('section.add', {});
  assert(r.ok, r.why);
  assert.equal(M.song.sections.length, 2);
  r = await m.did('session.name', { k: 1, value: 'VERSE' });
  assert(r.ok, r.why);

  // Copy section 1 -> section 2
  r = await m.did('section.copy', { k: 1 });
  assert(r.ok, r.why);
  assert.equal(M.song.sections.length, 3);
  r = await m.did('session.name', { k: 2, value: 'CHORUS' });
  assert(r.ok, r.why);

  // Reorder section 2 to index 1
  const beforeMove = m.song();
  r = await m.did('section.move', { k: 2, to: 1 });
  assert(r.ok, r.why);
  assert.deepEqual(A.sessionState(M.song, 0).sections.map(s => s.name), ['INTRO', 'CHORUS', 'VERSE']);
  assert.deepEqual(Schema.validate(M.song), []);

  Doc.undo();
  assert.equal(m.song(), beforeMove, 'reorder is one undo');
});

test('session.switch changes a player loop across Room, Arrange, and Canvas in one undo', async () => {
  m.load(m.blank);
  await m.did('stand.all');
  const t = 1;
  A.selectTrack(t);
  let r = await m.did('pattern.new', {});
  assert(r.ok, r.why);
  const newPat = M.song.tracks[t].patterns.length - 1;
  const before = m.song();

  r = await m.did('session.switch', { t, p: newPat, k: 0 });
  assert(r.ok, r.why);
  assert.equal(r.steps, 1);
  assert.equal(M.song.scenes[0].pats[t], newPat, 'Arrange scene updated to new loop');
  assert.equal(M.song.tracks[t].cur, newPat);
  assert.equal(A.sessionState(M.song, 0).players.find(p => p.t === t).playingPat, newPat);
  assert.deepEqual(Schema.validate(M.song), []);

  Doc.undo();
  assert.equal(m.song(), before);
});

test('session.record creates a new section with a fresh pattern for the active player in one undo', async () => {
  m.load(m.blank);
  await m.did('stand.all');
  const t = 1;
  const secs0 = M.song.sections.length;
  const pats0 = M.song.tracks[t].patterns.length;
  const before = m.song();

  const r = await m.did('session.record', { t, name: 'SOLO TAKE', bars: 4 });
  assert(r.ok, r.why);
  assert.equal(r.steps, 1);
  assert.equal(M.song.sections.length, secs0 + 1);
  assert.equal(M.song.tracks[t].patterns.length, pats0 + 1);
  const st = A.sessionState(M.song, 0);
  assert.equal(st.sections[1].name, 'SOLO TAKE');
  assert.equal(st.sections[1].bars, 4);
  assert.equal(st.sections[1].scene.pats[t], pats0, 'new section points player to fresh empty pattern');
  assert.deepEqual(Schema.validate(M.song), []);

  Doc.undo();
  assert.equal(m.song(), before, 'one undo removes both the new section and fresh pattern');
});
