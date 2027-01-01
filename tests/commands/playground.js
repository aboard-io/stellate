// PLAYGROUND WITH NO PAGE: a script opens the field of genres, moves and blends its players, records, and keeps the take.
'use strict';
/** @typedef {{ genre: string, pin: boolean, mute: boolean, linked: boolean, copy?: boolean, blend?: { from: string, to: string, amount: number } }} Seat
 * @typedef {{ name: string, bpm: number, tracks: { patterns: unknown[] }[] }} Song
 * @typedef {{ M: { song: Song }, errors: string[] }} Harness
 * @typedef {{ (ok: unknown, why?: string): void, strictEqual(a: unknown, b: unknown, why?: string): void, deepStrictEqual(a: unknown, b: unknown, why?: string): void, match(s: string, r: RegExp, why?: string): void }} Assert
 * @typedef {{ S88C: { exec(id: string, args?: object, o?: object): unknown, can(id: string, args: object): boolean, whyNot(id: string, args: object): string, get(id: string): unknown },
 *   S88App: { field?: { seats: Seat[], tick(): void, status(): { playing: boolean, recording: boolean, length: number } }, playground?: { points: { x: number, y: number }[], playing(): boolean },
 *     playgroundField(clock: () => number): void }, S88Doc: { undo(): void } }} Page */
module.exports = (/** @type {Harness} */ H, /** @type {Assert} */ assert) => {
  const of = (/** @type {string} */ name) => Reflect.get(globalThis, name);
  /** @type {Page} */ const page = Object.assign({}, { S88C: of('S88C'), S88App: of('S88App'), S88Doc: of('S88Doc') });
  const { S88C: C, S88App: A, S88Doc: D } = page, { M } = H;
  const seats = () => { const f = A.field; assert(f, 'the field is open'); return f ? f.seats : []; };
  const run = async (/** @type {string} */ id, /** @type {object} */ args = {}, /** @type {object} */ how = {}) => { assert.strictEqual(C.whyNot(id, args) || '', '', id); await C.exec(id, args, how); };
  return {
    async 'playground: closed, every act says what to do first'() {
      await C.exec('playground.close');
      /** @type {[string, object][]} */ const acts = [['playground.play', {}], ['playground.place', { i: 0, genre: 'HOUSE' }], ['playground.pin', { i: 0 }], ['playground.record', {}]];
      for (const [id, args] of acts) {
        assert(!C.can(id, args), id); assert.match(C.whyNot(id, args), /open/i, id);
      }
    },
    async 'playground: a script moves, pins, links, doubles and blends the players'() {
      const song = JSON.stringify(M.song); await run('playground.open'); assert.strictEqual(seats().length, 6);
      await run('playground.place', { i: 0, genre: 'JUNGLE' }); assert.strictEqual(seats()[0]?.genre, 'JUNGLE');
      await run('playground.pin', { i: 0, on: true }); await run('playground.pin', { i: 0, on: true }); assert.strictEqual(seats()[0]?.pin, true, 'on is on, however often it is said');
      assert.match(C.whyNot('playground.place', { i: 0, genre: 'HOUSE' }), /unpin/i);
      await run('playground.pin', { i: 0, on: false });
      await run('playground.group', { who: '0,1' }); await run('playground.place', { i: 1, genre: 'MINUET' });
      assert.deepStrictEqual(seats().slice(0, 2).map(s => s.genre), ['MINUET', 'MINUET'], 'two in a group go together');
      assert.match(C.whyNot('playground.group', { who: '0,98' }), /player/i);
      await run('playground.undo'); assert.strictEqual(seats()[0]?.genre, 'JUNGLE');
      await run('playground.clone', { i: 0 }); assert.strictEqual(seats().length, 7); await run('playground.remove', { i: 6 }); assert.strictEqual(seats().length, 6);
      await run('playground.blend', { i: 2, from: 'HOUSE', to: 'DISCO', amount: 40 }); assert.strictEqual(seats()[2]?.blend?.amount, 40);
      await run('playground.mute', { i: 2 }); assert.strictEqual(seats()[2]?.mute, true);
      await run('playground.close'); assert.strictEqual(A.field, undefined); assert.strictEqual(JSON.stringify(M.song), song, 'the song is as it was');
    },
    async 'playground: a take goes to Arrange, and one Undo brings the song back'() {
      const song = JSON.stringify(M.song); let step = 0; await run('playground.open'); A.playgroundField(() => step);
      await run('playground.record'); assert(A.field?.status().recording);
      step = 32; A.field?.tick(); await run('playground.route', { i: 1, path: 'JUNGLE|MINUET' });
      step = 64; await run('playground.finish'); assert.strictEqual(A.field?.status().length, 4);
      await run('playground.listen'); await run('playground.stop'); assert.strictEqual(JSON.stringify(M.song), song);
      await run('playground.keep', {}, { confirmed: true }); assert(JSON.stringify(M.song) !== song);
      await run('playground.close'); D.undo(); assert.strictEqual(JSON.stringify(M.song), song);
    },
    async 'playground: the mixer has the same transport'() {
      const song = JSON.stringify(M.song); await run('playground.open', { mixer: true }); assert(A.playground && !A.field);
      assert.match(C.whyNot('playground.pin', { i: 0 }), /map/i);
      await run('playground.tug', { i: 1, x: 0.1, y: 0, begin: true }); assert(A.playground?.playing()); assert.strictEqual(A.playground?.points[1]?.x, 0.1);
      await run('playground.undo'); await run('playground.again'); await run('playground.stop'); await run('playground.close');
      assert.strictEqual(JSON.stringify(M.song), song);
    },
    async 'playground: a genre is pulled toward another with no page'() {
      await C.exec('design.genre.open', { name: 'HOUSE' });
      await run('design.genre.pull', { mix: { DISCO: 50 } }); await run('design.genre.tendency', { id: 'cluster0', value: 50 });
      assert.match(C.whyNot('design.genre.pull', { mix: { 'NO SUCH': 50 } }), /genre/i);
    },
  };
};
