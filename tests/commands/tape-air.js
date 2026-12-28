// THE AIR round the Tape Table (docs/TAPE-TABLE.md; ui/os/app/tape-air.js) into the real engine: loudspeakers and microphones
// whose places are heard. What the air does sample by sample is tests/s88tapeair.cpp.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, A = window.S88App, T = {};
  const run = async (id, args) => { const r = await C.exec(id, args || {}); await H.tick(3); H.frames(2); await H.tick(2); return r; };
  const t = () => M.song.tapeTable, now = () => M.tapeTable;
  T['tape air: loudspeakers and microphones are put down, carried, turned and taken away'] = async () => {
    await run('room.tape.use', { value: 'BARK' }); assert(!t().air); assert(!C.can('room.air.amp', { value: 10 })); await run('room.air.speaker', {}); await run('room.air.mic', {}); assert.strictEqual(t().air.speakers.length, 1); assert.strictEqual(t().air.mics.length, 1);
    await run('room.air.speaker', { x: 100, y: 100, turn: 90 }); await run('room.air.speakerMove', { k: 1, x: 300, y: -200 }); assert.deepStrictEqual(t().air.speakers[1], { x: 300, y: -200, z: 52, turn: 90, level: 50 }); assert.strictEqual(t().air.mics[0].z, 46);
    await run('room.air.speakerTurn', { k: 1, value: 180 }); await run('room.air.speakerLevel', { k: 1, value: 80 }); await run('room.air.speaker', {}); await run('room.air.speaker', {}); assert(!C.can('room.air.speaker', {})); await run('room.air.mic', {}); assert(!C.can('room.air.mic', {})); await run('room.air.micTake', { k: 0 }); assert.strictEqual(t().air.mics.length, 1);
    assert.deepStrictEqual(window.S88Schema.validate(M.song), []); await run('room.air.speakerTake', { k: 1 }); assert.strictEqual(t().air.speakers.length, 3); H.undo(); assert.strictEqual(t().air.speakers[1].turn, 180); assert(!C.can('room.air.speakerTake', { k: 7 }));
    const a = JSON.parse(JSON.stringify(M.song)); await run('room.air.speakerMove', { k: 0, x: -300, y: 40 }); assert(M.editsBetween(a, M.song).length < 12, 'carried, only its values are sent');
  };
  T['tape air: the loop is heard in the air, goes back on the tape, and near enough it howls'] = async () => {
    await H.ready; H.eng('stop'); await run('room.tape.use', { value: 'BARK' }); await run('room.tape.lock', { value: 'FREE' }); await run('room.air.speaker', { x: -900, y: 170, turn: 0 }); await run('room.air.speakerLevel', { k: 0, value: 60 }); await run('room.air.mic', { x: 20, y: 185 }); await run('room.air.micLevel', { k: 0, value: 58 });
    await run('room.tape.record'); H.engAudio(0.1, 0); H.engAudio(A.tapeSecs() + 1, 0); assert.strictEqual(now().state, 'PLAY'); H.engAudio(4, 0); const quiet = now().mics[0];
    await run('room.air.speakerMove', { k: 0, x: -60, y: 185 }); await run('room.air.amp', { value: 100 }); H.engAudio(8, 0); const loud = now().mics[0]; assert(loud > 0.1 && loud > quiet * 20, 'it howls: ' + quiet + ' / ' + loud); assert(now().speakers[0] <= 1);
    await run('room.air.speakerMove', { k: 0, x: -900, y: 170 }); await run('room.air.amp', { value: 0 }); H.engAudio(1, 0); assert(now().mics[0] < loud * 0.3, 'taken away, it stops: ' + now().mics[0]); await run('room.tape.clear'); H.engAudio(0.5, 0); assert.strictEqual(now().state, 'EMPTY'); await run('room.tape.remove');
  };
  T['tape air: a song that asks for what the table does not have opens without it'] = async () => {
    await run('room.tape.use', { value: 'BARK' }); await run('room.air.speaker', {}); const plain = JSON.parse(JSON.stringify(M.song)), s = JSON.parse(JSON.stringify(plain)); s.tapeTable.other = { x: 1 }; s.tapeTable.air.other = 50;
    window.S88Doc.load(s); await H.tick(3); assert.deepStrictEqual(t().things, plain.tapeTable.things); assert.deepStrictEqual(window.S88Schema.validate(M.song), []); assert.strictEqual(t().air.speakers.length, 1); assert.deepStrictEqual(H.errors, []); await run('room.tape.remove');
  };
  return T;
};
