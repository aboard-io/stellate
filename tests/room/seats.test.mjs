// The arrangement in the room (ui/os/app/stand.js, `stand.all`): every track gets a place with its own sound, like beside like, in one step
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { room } from './machine.mjs';

const m = await room(), { M, T } = m;
const songs = fs.readdirSync('ui/songs').filter(f => f.endsWith('.json') && f !== 'index.json');
const seated = () => {
  const s = T.state(M.song.tracks.find(t => t.host?.id === T.ID).host.state);
  return M.song.tracks.flatMap((t, i) => { const slot = t.host?.id === 'stand' ? t.host.state.slot : t.stands; return slot >= 0 ? [{ i, t, o: T.at(s, slot) }] : []; });
};

test('seat: every track of every song that ships gets a place, and one Undo takes them all back', async () => {
  for (const f of songs) {
    m.load(fs.readFileSync('ui/songs/' + f, 'utf8')); const was = m.song(), many = M.song.tracks.filter(t => t.host?.id !== T.ID).length;
    const r = await m.did('stand.all'); assert(r.ok, f + ': ' + (r.why || r.threw)); assert.equal(r.steps, 1, f + ': one step');
    const on = seated(); assert(on.length <= many && on.length >= many - 1, `${f}: ${on.length} of ${many}`);
    assert.equal(new Set(on.map(q => q.o.slot)).size, on.length, f + ': nobody shares a place');
    m.Doc.undo(); assert.equal(m.song(), was, f + ': Undo');
  }
});
test('seat: nobody stands in anybody, and all are inside the walls', async () => {
  for (const f of songs) {
    m.load(fs.readFileSync('ui/songs/' + f, 'utf8')); await m.did('stand.all');
    const s = T.state(M.song.tracks.find(t => t.host?.id === T.ID).host.state);
    for (const q of seated()) assert(Math.abs(q.o.x) < s.room.w / 2 && Math.abs(q.o.y) < s.room.d / 2, `${f}: ${q.t.name} is outside`);
    const l = seated(); for (const a of l) for (const b of l) if (a.i < b.i) assert(Math.hypot(a.o.x - b.o.x, a.o.y - b.o.y) > 25, `${f}: ${a.t.name} in ${b.t.name}`);
  }
});
test('seat: a track without a body of its own keeps its sound, at a loudspeaker set to unity', async () => {
  m.load(fs.readFileSync('ui/songs/karaoke-mall.json', 'utf8')); const was = JSON.parse(m.song()); await m.did('stand.all');
  for (const { i, t, o } of seated()) {
    const sings = m.A.W.sings(t);
    if (!sings) assert.equal(o.kind, 'speaker', t.name);
    else assert(['singer', 'baritone', 'choristers'].includes(o.kind), t.name);
    assert.deepEqual(t.patch, was.tracks[i].patch, t.name); assert.equal(t.level, was.tracks[i].level);
    if (!sings) assert.equal(o.set.LEVEL ?? 50, 50, t.name);
  }
});
test('seat: asked twice, it says that all stand there', async () => {
  m.load(fs.readFileSync('ui/songs/fugue.json', 'utf8')); await m.did('stand.all'); const r = await m.did('stand.all');
  assert(!r.ok && r.why, 'it says why'); assert.equal(r.steps, 0);
});

test('seat: the desk and its inserts keep their places and survive a brick', async () => {
  m.load(fs.readFileSync('ui/songs/six-in-a-room.json', 'utf8'));
  await m.did('stand.all');
  const machines = () => m.table().things.filter(t => t.kind === 'machine');
  assert.equal(machines().length,0);
  const mix = () => JSON.stringify([M.song.buses, M.song.master, M.song.mix,
    M.song.tracks.map(({ host, ...q }) => q)]);
  const before = mix();
  for (const kind of ['desk']) {
    const { slot, insert } = m.table().things.find(t => t.kind === kind);
    for (const [id, args] of [
      ['room.move',{ slot, x:-250, y:200 }], ['room.throw',{ what:'brick', slot }],
      ['room.take',{ slot }], ['room.add',{ kind, ...(insert && { insert }) }]
    ]) {
      const r = await m.did(id,args);
      assert(r.ok, id + ' ' + (r.why || r.threw));
      assert(mix() === before,id);
    }
  }
  m.load(m.song());
  assert.equal(machines().length,0);
  assert(m.table().things.some(t => t.kind === 'desk'));
});

test('seat: the first cabinet leaves the instrument alone and leaves its inserts on the bus', async () => {
  m.load(fs.readFileSync('ui/songs/six-in-a-room.json', 'utf8'));
  const tracks = M.song.tracks.slice();
  const result = await m.did('room.add',{ kind:'desk' });
  assert(result.ok, result.why);
  assert.equal(m.table().things[0].kind,'desk');
  assert.equal(M.song.tracks.length,tracks.length+1);
  assert.deepEqual(M.song.tracks.slice(0,tracks.length),tracks);
  const twice = await m.did('room.add',{ kind:'desk' });
  assert(!twice.ok);
  assert.equal(m.table().things.length,1);
});

const patches = JSON.parse(fs.readFileSync('ui/presets/patches.json', 'utf8'));
/** @param {number} prog */
const gmPatch = prog => m.w.S88GmTable.patch(prog, { patches });
/** @param {Patch} patch */
const seat = patch => T.stands.seats({ ...M.song, tracks:[M.newTrack(0, { mode:1, patch })] })[0].kind;

test('seat: GM keeps the six original players and the other new matches', () => {
  const { things } = JSON.parse(fs.readFileSync('ui/table/gm-room.json', 'utf8'));
  const song = JSON.parse(m.blank);
  for (const [prog,kind] of [
    [42,'cello'], [57,'trombone'], [65,'saxophone'], [71,'clarinet'], [12,'marimba'], [40,'violin'],
    [7,'clav'], [11,'concert-vibraphone'], [24,'nylon-guitar'], [25,'steel-guitar'],
    [29,'overdriven-guitar'], [46,'pedal-harp'], [110,'fiddle'],
    [35,'fretless-bass'], [2,'electric-grand'], [22,'harmonica'], [23,'bandoneon'],
    [109,'bagpipe'], [106,'shamisen'], [79,'ocarina']
  ]) {
    const patch = gmPatch(prog);
    assert.equal(things[prog],kind);
    assert.equal(seat(patch),kind);
    // A familiar word in the track name must not override the sounding patch.
    song.tracks[0] = M.newTrack(0, { mode:1, name:'Flute', patch });
    m.load(JSON.stringify(song));
    assert.equal(m.A.standLike(0),kind);
  }
});

test('seat: a layered program cannot claim a single sounding operator', () => {
  assert.equal(seat(gmPatch(21)),'accordion');
  assert.equal(seat({...gmPatch(21), name:'Custom'}),'accordion');
  assert.equal(seat({...gmPatch(23), name:'Custom'}),'bandoneon'); // (it is known by its instrument, whatever it is called)
  for (const k of T.THINGS) if (k.gm?.[1].includes('+')) assert(!k.sounds,k.id);
});

test('seat: back-row players are measurably quieter than front-row players within room-steady bounds', async () => {
  const { table, rms, db } = await import('../table/harness.mjs');
  const { band, play } = await import('../table/room.test.mjs');
  const levelAt = async y => {
    const s = T.state({
      ...table([['snare', 0, y]], [], { from: 'KEYS', mics: [[-34, 230, 150], [34, 230, 150]] }),
      room: { w: 1200, d: 1800, h: 320, walls: 'WOOD', mix: 50 },
    });
    const out = (await play(band(s, [{ slot: 0, notes: [[0, 38, 1, 100]] }]))).render(0.8);
    return db(rms(out));
  };
  const front = await levelAt(30);   // ~200 cm behind the mic plane
  const back = await levelAt(-670);  // ~900 cm behind the mic plane
  const diff = front - back;
  assert(diff > 0.25 && diff < 3.0, `front=${front.toFixed(2)} dB, back=${back.toFixed(2)} dB, diff=${diff.toFixed(2)} dB`);
});
