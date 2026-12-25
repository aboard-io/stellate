// The Synth Book by command (ui/os/app/synth-book.js): a record opened by any of its names, its three things held away and let
// go, and a strange state; and none of it in the song. With no engine it is silent, and says so.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, W = /** @type {any} */ (window), C = W.S88C, Desk = W.S88SynthbookDesk, T = {};
  const run = async (id, args) => { const r = await C.exec(id, args || {}); await H.tick(2); return r; };
  T['synth book: a record is opened by its name, its id or a sound it speaks for, and no other'] = async () => {
    const { records } = await Desk.index();
    assert(records.length >= 40, 'the book has ' + records.length);
    for (const word of ['clarinet', 'Clarinet', 'model/wind/clarinet', 'patches:clarinet-model']) {
      Desk.close();
      await run('synthbook.record', { value: word, stay: true });
      assert.strictEqual(Desk.record && Desk.record.id, 'model/wind/clarinet', word);
    }
    await run('synthbook.record', { value: 'no such thing', stay: true });
    assert.strictEqual(Desk.record.id, 'model/wind/clarinet');
  };
  T['synth book: a pin is held and let go, and the song is as it was'] = async () => {
    Desk.close();
    const was = JSON.stringify(M.song);
    assert.strictEqual(C.exec('synthbook.hold', { value: 1 }), false, 'nothing is open');
    await run('synthbook.record', { value: 'clarinet', stay: true });
    await run('synthbook.hold', { value: 2 });
    assert.deepStrictEqual(Desk.held, { kind: 'defines', i: 1 });
    assert.deepStrictEqual(Desk.stateOf(Desk.held).set, Desk.record.defines[1].remove);
    assert.strictEqual(C.exec('synthbook.hold', { value: 4 }), false, 'it has three');
    await run('synthbook.whole');
    assert.strictEqual(Desk.held, null);
    assert.strictEqual(JSON.stringify(M.song), was);
  };
  T['synth book: with no engine there is no sound in its place, and it says so'] = async () => {
    await run('synthbook.record', { value: 'clarinet', stay: true });
    await run('synthbook.strange', { value: 1 });
    assert.strictEqual(Desk.on, false);
    assert(Desk.say, 'it says why');
    assert.strictEqual(Desk.held.kind, 'strange');
    Desk.close();
  };
  return T;
};
