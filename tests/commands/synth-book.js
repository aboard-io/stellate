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
  T['synth book: a page by its address, its name or what it is of; its dials turn, and stay inside their range'] = async () => {
    for (const word of ['rooms/plate', 'plate', 'Plate']) { Desk.close(); await run('synthbook.page', { value: word, stay: true }); assert.strictEqual(Desk.page && Desk.page.id, 'rooms/plate', word); }
    const was = JSON.stringify(M.song), decay = Desk.dials.find(q => q.name === 'decay');
    await run('synthbook.turn', { name: 'decay', value: 80 });
    assert.strictEqual(Desk.stands(decay), 80);
    await run('synthbook.turn', { name: 'decay', value: 900 });
    assert.strictEqual(Desk.stands(decay), 80);
    assert.strictEqual(C.exec('synthbook.turn', { name: 'colour', value: 1 }), false, 'it has no such dial');
    assert.strictEqual(C.exec('synthbook.key', { value: 60 }), false, 'an effect has no keys');
    await run('synthbook.past'); assert.strictEqual(Desk.past, true);
    const other = Desk.sketchOff(); await run('synthbook.sketch'); assert.strictEqual(Desk.sketchOff(), !other); await run('synthbook.sketch', { value: !other }); assert.strictEqual(Desk.sketchOff(), other);
    assert.strictEqual(JSON.stringify(M.song), was, 'the song is as it was');
    await run('synthbook.record', { value: 'clarinet', stay: true }); assert.strictEqual(Desk.page, null, 'one of the two is open');
    Desk.close();
  };
  T['synth book: a page is put on a track as its dials stand, in one step'] = async () => {
    const track = () => JSON.stringify(M.song.tracks[1]);
    for (const [page, set, there] of [['rooms/plate', { decay: 80 }, () => M.song.tracks[1].inserts.at(-1).type === 'VERBLAB' && M.song.tracks[1].inserts.at(-1).p[0] === 80]]) {
      const was = track();
      await run('synthbook.page', { value: page, stay: true });
      for (const [name, value] of Object.entries(set)) await run('synthbook.turn', { name, value });
      await run('synthbook.use', { t: 1 });
      assert(there(), page + ' is on the track');
      await run('edit.undo'); assert.strictEqual(track(), was, page + ' is one step');
    }
    Desk.close();
  };
  T['synth book: with no engine there is no sound in its place, and it says so'] = async () => {
    await run('synthbook.record', { value: 'clarinet', stay: true });
    await run('synthbook.strange', { value: 1 });
    assert.strictEqual(Desk.on, false);
    assert(Desk.say, 'it says why');
    assert.strictEqual(Desk.held.kind, 'strange');
    Desk.close();
  };
  T['synth book: stopped and played again while it loads, it plays what is open now, once'] = async () => {
    const { S88Audition, S88Web, AudioContext } = W, asked = [], waits = [];
    const tick = () => H.tick(8);
    let running = null;
    const player = () => ({
      on: null, an: null,
      // (the engine is slow: each song waits until it is let through, and one that was stopped is refused, as the real one does)
      async play(id) {
        const mine = running = {};
        asked.push(id);
        await new Promise(go => { waits.push(go); });
        if (running !== mine) return false;
        this.on = id;
        return true;
      },
      async change() { return true; },
      stop() { running = null; this.on = null; },
      end() { this.stop(); }
    });
    const Real = S88Audition || {}, Play = W.S88SynthbookPlay, song = Play.song;
    Object.assign(W, { S88Audition: { ...Real, player }, S88Web: { engine: () => {} }, AudioContext: function () {} });
    Play.song = async (/** @type {any} */ record) => ({ title: record.title });
    try {
      Desk.close();
      await Desk.open('model/wind/clarinet');
      const first = Desk.play();
      for (let i = 0; i < 50 && !waits.length; ++i) await tick();
      assert.deepStrictEqual(asked, ['book:model/wind/clarinet']);
      await Desk.open('model/bowed/violin');
      const second = Desk.play();
      for (let i = 0; i < 50 && waits.length; ++i) { waits.shift()(); await tick(); }
      await first; await second;
      assert.deepStrictEqual(asked, ['book:model/wind/clarinet', 'book:model/bowed/violin']);
      assert(Desk.on && !Desk.say, 'the violin is playing');
      // the same record, stopped and begun again
      Desk.stop();
      const third = Desk.play();
      for (let i = 0; i < 50 && !waits.length; ++i) await tick();
      Desk.stop();
      const fourth = Desk.play();
      for (let i = 0; i < 50 && (waits.length || i < 3); ++i) { (waits.shift() || (() => {}))(); await tick(); }
      await third; await fourth;
      assert(Desk.on && !Desk.say && running, 'and playing again');
      // one note of an operator that the record speaks of, by the same player, for a moment
      const one = C.exec('synthbook.hear', { id: 'op:SAW' });
      for (let i = 0; i < 50 && !waits.length; ++i) await tick();
      for (let i = 0; i < 50 && waits.length; ++i) { waits.shift()(); await tick(); }
      await one;
      assert.strictEqual(asked.at(-1), 'book:op:SAW'); assert(!Desk.on && running);
      H.wait(3600); assert.strictEqual(running, null, 'it ends by itself');
      assert.strictEqual(C.exec('synthbook.hear', { id: 'patches:poly-synth' }), false); assert(/library\.hear/.test(W.S88Host.said.at(-1)));
    } finally {
      Desk.end();
      Desk.close();
      Play.song = song;
      Object.assign(W, { S88Audition, S88Web, AudioContext });
    }
  };
  return T;
};
