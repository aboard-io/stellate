// THE GENRE SLIDER ON WHOLE SONGS: a song of any genre goes all the way to another and back to what it was. (What each layer
// does is in tests/genre-slider.test.mjs, which has no song to write in.)
'use strict';
/** @typedef {{ S88C: { exec(id: string, args?: object, o?: object): unknown, whyNot(id: string, args: object): string }, S88Doc: { errors: string[] }, S88: { song: { bpm: number, tracks: object[] } } }} Page */
module.exports = (/** @type {object} */ _H, /** @type {{ strictEqual(a: unknown, b: unknown, why?: string): void, notDeepStrictEqual(a: unknown, b: unknown, why?: string): void, deepStrictEqual(a: unknown, b: unknown, why?: string): void }} */ assert) => {
  /** @type {Page} */ const page = Object.assign({}, { S88C: Reflect.get(globalThis, 'S88C'), S88Doc: Reflect.get(globalThis, 'S88Doc'), S88: Reflect.get(globalThis, 'S88') }); const { S88C: C, S88: M } = page;
  /** @type {{ [name: string]: () => Promise<void> }} */ const T = {};
  // (a one-track song, a band, an orchestra, effects side by side, and a count of three)
  for (const [from, to] of [['LIED', 'JAZZ'], ['PHILLYSOUL', 'JAZZ'], ['GRAND OPERA', 'MBUBE'], ['NOIR-HOP', 'TECHNO'], ['JAZZ WALTZ', 'JAZZ']])
    T[`genre slide: ${from} goes all the way to ${to}, and back to itself`] = async () => {
      await C.exec('band.newSong', { genre: from }, { confirmed: true });
      const was = JSON.parse(JSON.stringify(M.song.tracks));
      await C.exec('band.sliderTarget', { genre: to });
      for (const value of [50, 70, 100]) assert.strictEqual(await C.exec('band.slider', { value }), true, value + '%: ' + C.whyNot('band.slider', { value }));
      assert.notDeepStrictEqual(JSON.parse(JSON.stringify(M.song.tracks)), was);
      await C.exec('band.sliderReset'); assert.deepStrictEqual(JSON.parse(JSON.stringify(M.song.tracks)), was);
    };
  return T;
};
