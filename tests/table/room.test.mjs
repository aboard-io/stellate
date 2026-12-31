// A band in a room (docs/ROOM.md): tracks that each play one thing on the Table, and what the microphones hear of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { T, M, H, E, SR, engine, table, rms, db, peak, same } from './harness.mjs';

/** a song: track 0 is the room's, and each of PLAYERS a track that stands at a slot of it: { slot, notes: [[at, note, long, hard]], more } */
export const band = (state, players, o = {}) => {
  const s = M.initSong(1), bars = o.bars || 8, len = Math.min(256, 16 * bars);
  const track = (name, notes, host, more = {}) => {
    const p = M.newPattern('A', len); p.notes = (notes || []).map(([at, n, l, v]) => M.note({ s: Math.floor(at), o: Math.round((at % 1) * 100), n, l, v: v || 100 }));
    const tr = M.newTrack(0, { name, mode: 0, patterns: [E.fillPattern(p)], out: 0, inserts: [] });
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
      assert(loud[w] > 0.01, k + ' sounds'); loud.forEach((v, i) => { if (i !== w) assert(v < loud[w] * (i === 1 ? 0.35 : 0.01), `${k} alone, and thing ${i} is at ${v}`); });
      assert(rms(alone[k]) > 0.003, k + ' on its strip: ' + db(rms(alone[k])));
    }
  });
  test('the same in blocks of any size, with every key up and down on its sample; and wherever the room stands among the tracks', async () => {
    const go = async (blocks, o = {}) => (await play(trio(o))).render(2.5, blocks), a = await go([128]);
    for (const [what, b] of [['again', await go([128])], ['64', await go([64])], ['mixed', await go([128, 32, 256, 16])], ['the room last', await go([128], { last: true })]]) try { same(a, b, 2e-6); } catch (x) { x.message = what + ': ' + x.message; throw x; }
  });

  const heard = async (o, secs = 2) => (await play(trio(o, o.look))).render(secs);
  const only = (...who) => Object.fromEntries(['horn', 'keys', 'drum'].filter(k => !who.includes(k)).map(k => [k, { mute: 1 }]));
  test('a muted player stops playing, for the others too; solo is that player and the room; and the room alone is all of them', async () => {
    const st = async o => { const e = await play(trio(o, ROOM, { trombone: { HEARS: 0 }, snare: { HEARS: 0 } })), loud = [0, 0, 0]; let b; for (let i = 0; i < 16; ++i) { b = e.render(0.1); e.status().tabletop.things.forEach((q, j) => { loud[j] = Math.max(loud[j], q[0]); }); } return { loud, b }; };
    const muted = await st({ horn: { mute: 1 } }); assert(muted.loud[0] === 0, 'the horn is still: ' + muted.loud); assert(muted.loud[2] > 0.01);
    const solo = await st({ horn: { solo: 1 } }); assert(solo.loud[0] > 0.01 && solo.loud[2] === 0, 'the horn alone: ' + solo.loud);
    // (what the pair hears of a player heard alone goes through)
    const pair = await heard({ horn: { solo: 1, level: 0 } }); assert(rms(pair) > 0.01, 'the room of a player heard alone: ' + db(rms(pair)));
    const room = await st({ room: { solo: 1 } }); assert(room.loud.every(v => v > 0.01), 'all of them play in a room heard alone: ' + room.loud);
    same(await heard({ room: { solo: 1 } }), await heard({ horn: { level: 0 }, keys: { level: 0 }, drum: { level: 0 } }), 1e-6);
  });
  test('a near microphone hears its neighbours by how far off they are, and turned from them; DRY is the near ones alone and ROOM the pair alone', async () => {
    // (the snare's own strip while only the horn plays)
    const bleed = async x => { const s = T.state({ ...table([['trombone', 0, 0], ['snare', x, 0]], [], { from: 'KEYS' }), room: ROOM }); return db(rms((await play(band(s, [{ slot: 0, notes: HORN, more: { level: 0 } }, { slot: 1 }], { room: { mute: 1 } }))).render(1.5))); };
    const own = db(rms((await play(band(T.state({ ...table([['trombone', 0, 0], ['snare', 100, 0]], [], { from: 'KEYS' }), room: ROOM }), [{ slot: 0, notes: HORN }, { slot: 1, more: { level: 0 } }], { room: { mute: 1 } }))).render(1.5)));
    const a = await bleed(100), b = await bleed(200), c = await bleed(400);
    assert(a < own - 12 && a > own - 24, `a metre off, beside its own: ${a} and ${own}`); assert(Math.abs(a - b - 6) < 1.2 && Math.abs(b - c - 6) < 1.2, `6 dB for every time as far: ${a} ${b} ${c}`);
    const mix = (v, o = {}) => heard({ ...o, look: { ...ROOM, mix: v } }), shut = { room: { mute: 1 } }, far = { horn: { level: 0 }, keys: { level: 0 }, drum: { level: 0 } };
    same(await mix(0), await mix(0, shut)); same(await mix(100), await mix(100, far)); same(await mix(0, shut), await mix(50, shut)); same(await mix(100, far), await mix(50, far)); // (nothing is heard twice)
  });
  test('two hands on one piano: a track that plays into the player plays there too', async () => {
    const s = band(three(), [{ slot: 0 }, { slot: 1, notes: KEYS }, { slot: 2 }]), hand = band(three(), [{ slot: 0 }, { slot: 1 }, { slot: 2 }, { notes: KEYS, more: { playsInto: 2 } }]);
    same(await (await play(s)).render(2), await (await play(hand)).render(2), 1e-6);
  });
  test('pedal, bend and breath are the player\'s own', async () => {
    const go = async (who, dst, v) => { const s = trio({}); const p = s.tracks[1 + who].patterns[0]; if (dst) p.lanes = [{ dst, vals: Array(p.len || 128).fill(v), play: 'LOOP', on: 1 }]; const e = await play(s); const loud = [0, 0, 0]; e.render(0.9); const b = e.render(0.3); e.status().tabletop.things.forEach((q, j) => { loud[j] = q[0]; }); return { b, loud }; };
    const as = await go(1), down = await go(1, 'SUSTAIN PEDAL', 127), other = await go(0, 'SUSTAIN PEDAL', 127);
    assert(down.loud[1] > as.loud[1] * 2, `the piano's pedal: ${as.loud[1]} and ${down.loud[1]}`); assert(other.loud[1] < as.loud[1] * 1.5, `the horn's does nothing to the piano: ${other.loud[1]}`);
    const soft = async v => { const s = trio(only('horn')); const p = s.tracks[1].patterns[0]; p.lanes = [{ dst: 'WIND BREATH', vals: Array(p.len || 128).fill(v), play: 'LOOP', on: 1 }]; return rms((await play(s)).render(0.7)); };
    const lo = await soft(30), hi = await soft(110); assert(hi > lo * 1.5, `hard blown ${db(hi)}, softly ${db(lo)}`);
  });
  test('the order they are put down in is not heard', async () => {
    const at = [['trombone', -150, 40, {}, 0], ['piano', 60, -60, { PEDAL: 100 }, 270], ['snare', 180, 160, {}, 0]], N = [HORN, KEYS, DRUM];
    const go = async order => { const s = T.state({ ...table(order.map(k => at[k]), [], { from: 'KEYS', chosen: 0 }), room: ROOM }); s.seed = 1; return (await play(band(s, order.map((k, i) => ({ slot: i, notes: N[k] }))))).render(1); };
    // (a thing's dice are by its slot, so each plays a little otherwise: it is how loud they are together that is compared, and what the piano answers)
    const a = await go([0, 1, 2]), b = await go([2, 1, 0]), c = await go([1, 0, 2]); for (const q of [b, c]) assert(Math.abs(db(rms(a)) - db(rms(q))) < 0.7, `${db(rms(a))} and ${db(rms(q))}`);
  });
  test('a round of things that hear each other stays within bounds, and dies away when nobody plays, with every ear and pedal open', async () => {
    for (const walls of ['CURTAIN', 'STONE']) {
      const s = T.state({ ...table([['harp', 0, 0, { HEARS: 100, WOOD: 100 }], ['harp', 60, 0, { HEARS: 100, WOOD: 100 }], ['piano', 0, 220, { PEDAL: 100, LOUD: 100, LID: 100 }, 270], ['trombone', 160, 0, { LOUD: 100 }]], [], { from: 'KEYS' }), level: 200, room: { ...ROOM, w: 300, d: 300, walls } });
      const e = await play(band(s, [0, 1, 2, 3].map(slot => ({ slot, notes: [[0, 45, 4, 127], [4, 57, 4, 127]] }))));
      const b = e.render(1.5); assert(peak(b) < 16 && Number.isFinite(peak(b)), 'its peak is ' + peak(b));
      e.render(2.5); let was = 1e9; for (let i = 0; i < 4; ++i) { const now = rms(e.render(1)); assert(now < was * 1.02 + 1e-6, `${walls}, second ${4 + i}: ${db(now)} after ${db(was)}`); was = now; }
      assert(was < 0.02, 'at last ' + db(was));
    }
  });
  test('the open piano answers the horn in a rest, and one that is damped does not', async () => {
    // The room itself still rings with the horn, so what the horn leaves with no piano there is taken away.
    const take = async set => { const s = T.state({ ...table([['trombone', -150, 40, {}, 64], ...(set ? [['piano', 60, -60, set, 270]] : [])], [], { from: 'KEYS' }), room: ROOM }); const e = await play(band(s, [{ slot: 0, notes: [[0, 53, 6, 110]] }, ...(set ? [{ slot: 1 }] : [])])); e.render(1.2); return e.render(0.4); };
    const horn = await take(null), less = (a, b) => a.map((v, i) => v - b[i]);
    const go = async (PEDAL, LID = 100) => { const b = await take({ PEDAL, LID }); return rms({ L: less(b.L, horn.L), R: less(b.R, horn.R) }); };
    // At this distance only the three pressure samples through the lid drive
    // the strings. A second feed straight to the bridge masks the lid loss.
    const open = db(await go(100)), closed = db(await go(100, 0)), damped = db(await go(0));
    assert(open > -80 && open < -65 && open - closed > 5 && open - damped > 30, JSON.stringify({ open, closed, damped }));
  });
  test('nobody plays the snare, and it answers the horn: with its wires on far more, with its ear shut not at all', async () => {
    const go = async set => { const s = T.state({ ...table([['trombone', -110, -10, {}, 12], ['snare', 0, 80, set]], [], { from: 'KEYS' }), room: ROOM }); const e = await play(band(s, [{ slot: 0, notes: [[0, 46, 6, 115]] }, { slot: 1 }])); let top = 0; for (let i = 0; i < 9; ++i) { e.render(0.1); top = Math.max(top, e.status().tabletop.things[1][0]); } return top; };
    const on = await go({ LEVER: 100 }), off = await go({ LEVER: 0 }), deaf = await go({ LEVER: 100, HEARS: 0 }); assert(off > 1e-3 && on > off * 2, `on ${db(on)}, off ${db(off)}`); assert(deaf < 1e-5, 'deaf ' + db(deaf));
  });
  test('walls: each gives a sound back as late as it is far, stone more than a curtain; without a room there is none', async () => {
    const go = async room => { const s = T.state({ ...table([['snare', 0, 0]], [], { from: 'KEYS', mics: [[0, 60, 120], [10, 60, 120]] }), room }); return (await play(band(s, [{ slot: 0, notes: [[0, 38, 1, 120]], more: { level: 0 } }]))).render(0.5); };
    const bare = await go({ ...ROOM, w: 1200, d: 1200, h: 900, walls: 'CURTAIN' }), hard = await go({ ...ROOM, w: 1200, d: 1200, h: 900, walls: 'STONE' }), none = await go(null);
    // The floor is common to both finishes. A larger room isolates it
    // until its first ceiling reflection arrives, after this 60 ms window.
    const floor = await go({ ...ROOM, w:4000, d:4000, h:1500 });
    const at = floor.L.findIndex((v,i) => Math.abs(v-none.L[i]) > 1e-6);
    const direct = none.L.findIndex(v => Math.abs(v)>1e-6);
    const path = (at-direct)*34300/SR+Math.hypot(60,120-72);
    assert(at>direct && Math.abs(path-Math.hypot(60,120+72)) < 10, 'floor path ' + path);
    let first = -1; hard.L.forEach((v, i) => { if (first < 0 && Math.abs(v - floor.L[i]) > 1e-5) first = i; });
    const cm = first / SR * 34300; assert(cm > 1050 && cm < 1700, `the first wall comes back after ${cm} cm`); // (six metres there and nearly as many back)
    const more = b => { let s = 0; b.L.forEach((v, i) => { if (i < SR*.06) s += (v - floor.L[i]) ** 2; }); return Math.sqrt(s); }; assert(more(hard) > 2.5 * more(bare), `stone ${more(hard)}, curtain ${more(bare)}`);
  });
  test('left alone the room sleeps, and wakes for a note', async () => {
    const e = await play(trio({ keys: { mute: 1 }, horn: { mute: 1 }, drum: { mute: 1 } })); e.render(1); const b = e.render(2); assert.equal(peak(b), 0); assert(b.ms / 20 < 6, 'it costs ' + b.ms / 20 + ' %');
  });
}
