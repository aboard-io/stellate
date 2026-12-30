// Stage (f) tests: Room sequencers & noise makers project cleanly into Arrange and Canvas
// with inline editors, printed-note commands, and 1-step undo.
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { room } from './room/machine.mjs';

const m = await room();
const { M, C, A, Doc, T, w } = m;
const Schema = w.S88Schema;

function fresh() {
  C.exec('song.init', {}, { confirmed: true });
}

test('Every Room sequencer and noise maker projects into Arrange and Canvas descriptors', () => {
  fresh();
  const kinds = ['pegwheel', 'comb', 'geneva', 'marbles', 'mallets', 'cam', 'singwheel', 'pendulum', 'quills', 'needleplate', 'tape', 'ball'];
  for (const kind of kinds) {
    assert.ok(C.when('room.add', { kind }), `can add ${kind} to Room`);
    C.exec('room.add', { kind });
  }
  // Add a fresh melodic track for stepseq, and drumgrid on track 0
  C.exec('track.add', { mode: 0 });
  const mel = M.song.tracks.findIndex(tr => tr.mode === 0 && tr.host?.id !== T.ID);
  assert.ok(C.when('seq.add', { kind: 'stepseq', track: mel }));
  C.exec('seq.add', { kind: 'stepseq', track: mel });
  assert.ok(C.when('seq.add', { kind: 'drumgrid', track: 0 }));
  C.exec('seq.add', { kind: 'drumgrid', track: 0 });
  // Add a Machine Builder track
  C.exec('builder.use', { value: 'lullaby' });
  C.exec('builder.keep', {});

  const all = A.roomSequencers(M.song);
  const foundKinds = new Set(all.map(x => x.kind));
  for (const kind of [...kinds, 'stepseq', 'drumgrid', 'builder']) {
    assert.ok(foundKinds.has(kind), `A.roomSequencers includes ${kind}`);
  }
  for (const sq of all) {
    assert.ok(sq.title && sq.title.length > 0, `${sq.kind} has title`);
    assert.ok(sq.cycleSteps >= 1, `${sq.kind} has positive cycleSteps`);
    assert.ok(Array.isArray(sq.hits), `${sq.kind} has hits array`);
    assert.ok(sq.summary && sq.summary.length > 0, `${sq.kind} has summary`);
    assert.ok(sq.openIn === 'room' || sq.openIn === 'lab:machine-builder', `${sq.kind} has valid openIn`);
  }
  // Room track owns Room-hosted clockwork & tape; bound tracks own stepseq/drumgrid/builder
  const rt = T.stands.room(M.song);
  assert.ok(A.roomSequencerForTrack(M.song, rt).some(x => x.kind === 'pegwheel'));
  assert.ok(A.roomSequencerForTrack(M.song, rt).some(x => x.kind === 'tape'));
  assert.ok(A.roomSequencerForTrack(M.song, 0).some(x => x.kind === 'drumgrid'));
  const bt = M.song.tracks.findIndex(tr => tr.host?.id === 'builder');
  assert.ok(A.roomSequencerForTrack(M.song, bt).some(x => x.kind === 'builder'));
  assert.deepEqual(Schema.validate(M.song), []);
});

test('Inline Arrange editing: seq.togglePin edits pegs in 1 undo and updates projection', () => {
  fresh();
  C.exec('room.add', { kind: 'pegwheel' });
  const peg = A.roomSequencers(M.song).find(x => x.kind === 'pegwheel');
  assert.ok(peg && peg.editable === 'pins');
  const hadStep3 = peg.hits.some(h => h.at === 3);

  assert.ok(C.when('seq.togglePin', { slot: peg.slot, step: 3 }));
  C.exec('seq.togglePin', { slot: peg.slot, step: 3 });
  const afterAdd = A.roomSequencers(M.song).find(x => x.slot === peg.slot);
  assert.equal(afterAdd.hits.some(h => h.at === 3), !hadStep3, 'step 3 toggled');
  assert.deepEqual(Schema.validate(M.song), []);

  // Toggle again removes it; undo restores it
  C.exec('seq.togglePin', { slot: peg.slot, step: 3 });
  const afterRemove = A.roomSequencers(M.song).find(x => x.slot === peg.slot);
  assert.equal(afterRemove.hits.some(h => h.at === 3), hadStep3, 'step 3 toggled back');

  Doc.undo();
  assert.equal(A.roomSequencers(M.song).find(x => x.slot === peg.slot).hits.some(h => h.at === 3), !hadStep3, '1 undo restores toggle');
});

test('Step sequencer direction & print, and tape loop bar length sync cleanly across views', () => {
  fresh();
  A.selectTrack(1);
  C.exec('note.add', { notes: [{ s: 0, n: 60, l: 2, v: 100 }, { s: 4, n: 67, l: 2, v: 90 }] });
  C.exec('seq.add', { kind: 'stepseq', track: 1 });
  const sq = A.roomSequencers(M.song).find(x => x.kind === 'stepseq');
  assert.ok(sq && sq.editable === 'steps' && sq.canPrint);
  assert.equal(sq.hits.length, 2, 'stepseq projects track notes');

  C.exec('seq.set', { slot: sq.slot, key: 'dir', value: 1 });
  assert.match(A.roomSequencers(M.song).find(x => x.slot === sq.slot).summary, /Rev/);

  const beforePats = M.song.tracks[1].patterns.length;
  assert.ok(C.when('seq.print', { slot: sq.slot }));
  C.exec('seq.print', { slot: sq.slot });
  assert.equal(M.song.tracks[1].patterns.length, beforePats + 1, 'seq.print writes a new pattern');

  // Tape loop bar length
  C.exec('room.add', { kind: 'tape' });
  C.exec('room.tape.bars', { value: 2 });
  const tape = A.roomSequencers(M.song).find(x => x.kind === 'tape');
  assert.ok(tape && tape.cycleSteps === 32, 'tape loop reflects 2-bar (32-step) cycle');
  assert.deepEqual(Schema.validate(M.song), []);
});

test('8. Passive River grid still offers direction and Print on its track',()=>{
  Doc.load(JSON.parse(readFileSync('ui/songs/river.json','utf8')));
  C.exec('stand.all',{});
  const grid=A.tabletop().things.find((/** @type {{kind:string}} */ o)=>o.kind==='drumgrid');
  const t=grid.seq.track;
  const card=()=>A.roomSequencerForTrack(M.song,t).find((/** @type {{slot:number}} */ x)=>x.slot===grid.slot);
  assert.equal(card()?.editable,'steps');
  assert.ok(A.roomSequencers(M.song).includes(card()));
  const {cmd,args}=card().printCmd;
  assert.equal(cmd,'seq.print');
  const count=M.song.tracks[t].patterns.length;
  assert.ok(C.when(cmd,args));
  C.exec(cmd,args);
  assert.equal(M.song.tracks[t].patterns.length,count+1);
  Doc.undo();
  assert.equal(card().passive,true);
  C.exec('seq.set',{slot:grid.slot,key:'dir',value:1});
  assert.equal(card().passive,false);
  Doc.undo();
  assert.equal(card().passive,true);
});
