// WHAT A COMMAND SAYS WHEN IT CANNOT: one that can run does run, and one that cannot says why in plain words and leaves the
// song as it was. tests/commands/sweep.js asks it of every command; here is each fault that it found.
'use strict';
/** @typedef {object} Args
 * @typedef {{ tracks: { mode: number }[], band?: { members: number[] } }} Song
 * @typedef {{ exec(id: string, args?: Args, o?: { confirmed?: boolean }): unknown, get(id: string): { run: () => unknown }, can(id: string, args: Args): boolean, whyNot(id: string, args: Args): string, writeErrors: string[] }} Commands
 * @typedef {{ S88C: Commands, S88Host: { say(s: string): void }, S88Doc: { errors: string[], load(s: Song): boolean } }} Page
 * @typedef {{ (ok: unknown, why?: string): void, strictEqual(a: unknown, b: unknown, why?: string): void, deepStrictEqual(a: unknown, b: unknown, why?: string): void, match(s: string, r: RegExp, why?: string): void }} Assert */
module.exports = (/** @type {{ M: { song: Song }, errors: string[] }} */ H, /** @type {Assert} */ assert) => {
  /** @type {Page} */ const page = Object.assign({}, { S88C: Reflect.get(globalThis, 'S88C'), S88Host: Reflect.get(globalThis, 'S88Host'), S88Doc: Reflect.get(globalThis, 'S88Doc') });
  const W = require('../command-walk')(H), { M } = H, { S88C: C, S88Host: Host, S88Doc: Doc } = page;
  /** @type {{ [name: string]: () => Promise<void> }} */ const T = {};
  /** a command run, and what it said @param {string} id @param {Args} [args] */
  const run = async (id, args = {}) => {
    /** @type {string[]} */ const said = [], say = Host.say;
    Host.say = s => { said.push(String(s)); say(s); };
    try { return { did: await C.exec(id, args, { confirmed: true }), said }; } finally { Host.say = say; }
  };
  /** it cannot run, says why, and nothing changes @param {string} id @param {Args} args @param {RegExp} why */
  const no = async (id, args, why) => {
    const was = M.song, errors = Doc.errors.length;
    assert.strictEqual(C.can(id, args), false, id + ' is offered');
    assert.match(C.whyNot(id, args), why, id);
    assert.strictEqual((await run(id, args)).did, false, id + ' ran');
    assert(M.song === was, id + ' changed the song'); assert.strictEqual(Doc.errors.length, errors, id + ' reached the song and was refused there');
  };

  T['refusals: a setting with no value given says so, and writes nothing'] = async () => {
    W.start(W.SONGS.wired?.());
    for (const id of ['sound.name', 'pattern.name', 'pattern.length']) {
      const was = M.song, errors = Doc.errors.length, { did, said } = await run(id);
      assert.strictEqual(did, false, id); assert.match(said.join(), /Choose a value/, id);
      assert(M.song === was); assert.strictEqual(Doc.errors.length, errors, id + ' wrote nothing');
    }
  };
  T['refusals: what the song itself refuses is said too, until the song is another'] = async () => {
    W.start(W.SONGS.wired?.());
    const args = { genre: 'NOT A GENRE' }; await no('band.sliderTarget', args, /genre/);
    const metro = C.get('transport.metro'), was = metro.run; metro.run = () => [{ op: 'set', path: ['bpm'], value: 'fast' }]; // (one that is broken, for as long as this takes)
    const errors = Doc.errors.length, heard = H.errors.length; // (it is meant to fail: nothing that is to be put right)
    try { assert.strictEqual((await run('transport.metro')).did, false); } finally { metro.run = was; }
    assert.match(C.whyNot('transport.metro', {}), /bpm/);
    Doc.errors.length = errors; H.errors.length = heard;
    assert.strictEqual((await run('song.bpm', { value: 97 })).did !== false, true); assert.strictEqual(C.whyNot('transport.metro', {}), '');
  };
  T['refusals: a chip voice or a cube is not offered where the sound is of another family'] = async () => {
    W.start(W.SONGS.kit?.()); C.exec('track.select', { t: M.song.tracks.findIndex(x => x.mode === 3) });
    await no('chip.op', { k: 0, value: 3 }, /change instrument family/);
    await no('chip.start', { name: 'MAJOR ARP' }, /change instrument family/);
    await no('cube.try', { name: 'BASIC SHAPES' }, /change instrument family/);
    await no('cube.make', { script: 'examples/cube-glass' }, /change instrument family/);
  };
  T['refusals: a course left open when another song comes checks nothing, and says so'] = async () => {
    W.start(W.SONGS.wired?.()); await C.exec('course.open', { name: 'counterpoint' });
    const few = W.SONGS.wired?.(); few.tracks = few.tracks.slice(0, 1); few.scenes.forEach((/** @type {{ pats: number[] }} */ s) => { s.pats = s.pats.slice(0, 1); });
    Doc.load(few);
    if (C.can('course.check', {})) await run('course.check'); else assert.match(C.whyNot('course.check', {}), /course/i);
    await C.exec('course.open', { name: 'counterpoint' }); assert(C.can('course.stop', {}), 'and it opens again');
    Doc.load(few); await C.exec('course.stop', {}); assert.match(C.whyNot('course.stop', {}), /NO COURSE/, 'or is left');
  };
  T['refusals: a music box whose pins miss the comb says so, as a refusal'] = async () => {
    W.start(W.SONGS.wired?.()); assert(C.can('builder.print', {}));
    const was = M.song, { did, said } = await run('builder.print');
    assert.strictEqual(did, false); assert.match(said.join(), /No pins reach the comb/); assert(M.song === was);
  };
  T['refusals: a loudness target with no purpose or number says what to choose'] = async () => {
    W.start(W.SONGS.wired?.()); await no('reference.target', {}, /streaming, club, speech, album/i);
  };
  T['refusals: a bounce to a new track writes only where it says it does'] = async () => {
    const n = C.writeErrors.length;
    const song = W.SONGS.wired?.(); song.band = { members: [0, 1, 4, -1] }; W.start(song); C.exec('track.select', { t: 0 });
    await run('bounce.run', { t: 0, what: 'track' });
    assert.deepStrictEqual(M.song.band?.members, [0, 2, 5, -1], 'the new track stands after the first');
    assert.deepStrictEqual(C.writeErrors.slice(n), []);
  };
  return T;
};
