// A band in a room (docs/ROOM.md): tracks that each play one thing on the Table, and what the microphones hear of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { T, M, H, E, SR, engine, table, rms, db, peak, same } from './harness.mjs';

void createRequire;
/** a song: track 0 is the room's, and each of PLAYERS a track that stands at a slot of it: { slot, notes: [[at, note, long, hard]], more } */
export const band = (state, players, o = {}) => {
  const s = M.initSong(1), bars = o.bars || 8, len = Math.min(256, 16 * bars);
  const track = (name, notes, host, more = {}) => {
    const p = M.newPattern('A', len); p.notes = (notes || []).map(([at, n, l, v]) => M.note({ s: Math.floor(at), o: Math.round((at % 1) * 100), n, l, v: v || 100 }));
    const tr = M.newTrack(0, { name, mode: 0, patterns: [E.pattern3(p)], out: 0, inserts: [] });
    return Object.assign(tr, { level: 80, pan: 0, sends: [], host, ...more });
  };
  s.sections = [Object.assign({}, s.sections[0], { bars: Math.max(bars, 8) })];
  const tracks = [track('ROOM', o.own, { id: T.ID, v: 1, name: 'R', notes: 'KEYS', state }, o.room), ...players.map((p, k) => track('P' + k, p.notes, p.slot == null ? undefined : { id: 'stand', v: 1, name: 'P', notes: 'KEYS', state: { slot: p.slot } }, p.more))];
  s.scenes = s.scenes.map(x => ({ ...x, pats: tracks.map(() => 0) }));
  return Object.assign(s, { bpm: o.bpm || 117, buses: [], tracks: o.last ? [...tracks.slice(1), tracks[0]] : tracks, scale: 'CHROMATIC', mix: Object.assign(M.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, limiter: 0 }) });
};
export const play = async (song, o = {}) => {
  const e = await engine(o.block); e.song = song;
  assert.equal(e.call('setSong', JSON.stringify(H.expand(song, false))), true, 'the engine took the song');
  e.call('transport', { mode: 'SONG' }); if (o.from) e.call('locate', { bar: o.from }); if (o.playing !== false) e.call('play');
  return e;
};
const ROOM = { w: 800, d: 600, h: 300, walls: 'WOOD', mix: 50 };
const three = (room = ROOM, set = {}) => T.state({ ...table([['trombone', -150, 40, set.trombone], ['piano', 60, -60, set.piano, 270], ['snare', 180, 160, set.snare]], [], { from: 'KEYS', chosen: 2 }), room });
const HORN = [[0, 53, 6, 100], [8, 58, 4, 90], [16, 50, 8, 110]], KEYS = [[2, 60, 3, 80], [2, 64, 3, 80], [10, 48, 4, 90]], DRUM = [[4, 38, 1, 100], [12, 38, 1, 70], [13.5, 38, 1, 50]];
const trio = (o = {}, room, set) => band(three(room, set), [{ slot: 0, notes: HORN, more: o.horn }, { slot: 1, notes: KEYS, more: o.keys }, { slot: 2, notes: DRUM, more: o.drum }], o);

if (process.argv[1]?.endsWith('room.test.mjs')) {
  test('each track plays its own thing, and is heard on its own strip', async () => {
    const all = await (await play(trio())).render(2), alone = {};
    assert(rms(all) > 0.01 && peak(all) < 3.9, 'the three are heard: ' + db(rms(all)));
    for (const [k, w] of [['horn', 0], ['keys', 1], ['drum', 2]]) {
      const e = await play(trio({ ...Object.fromEntries(['horn', 'keys', 'drum'].filter(x => x !== k).map(x => [x, { mute: 1 }])) })); const loud = [0, 0, 0];
      alone[k] = e.render(1.2); for (let i = 0; i < 6; ++i) { e.render(0.1); e.status().tabletop.things.forEach((q, j) => { loud[j] = Math.max(loud[j], q[0]); }); }
      assert(loud[w] > 0.01, k + ' sounds'); loud.forEach((v, i) => { if (i !== w) assert(v < loud[w] * 0.05, `${k} alone, and thing ${i} is at ${v}`); });
      assert(rms(alone[k]) > 0.003, k + ' on its strip: ' + db(rms(alone[k])));
    }
  });
  test('the same in blocks of any size, with every key up and down on its sample; and wherever the room stands among the tracks', async () => {
    const go = async (blocks, o = {}) => (await play(trio(o))).render(2.5, blocks), a = await go([128]);
    for (const [what, b] of [['again', await go([128])], ['64', await go([64])], ['mixed', await go([128, 32, 256, 16])], ['the room last', await go([128], { last: true })]]) try { same(a, b, 2e-6); } catch (x) { x.message = what + ': ' + x.message; throw x; }
  });
}
