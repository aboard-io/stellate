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
test('seat: a track without a body of its own keeps its sound, at a loudspeaker as loud as its fader is up', async () => {
  m.load(fs.readFileSync('ui/songs/karaoke-mall.json', 'utf8')); const was = JSON.parse(m.song()); await m.did('stand.all');
  for (const { i, t, o } of seated()) {
    assert.equal(o.kind, 'speaker', t.name); assert.deepEqual(t.patch, was.tracks[i].patch, t.name); assert.equal(t.level, was.tracks[i].level);
    assert.equal(o.set.LEVEL ?? 50, Math.round(Math.min(100, t.level / 2)), t.name);
  }
});
test('seat: asked twice, it says that all stand there', async () => {
  m.load(fs.readFileSync('ui/songs/fugue.json', 'utf8')); await m.did('stand.all'); const r = await m.did('stand.all');
  assert(!r.ok && r.why, 'it says why'); assert.equal(r.steps, 0);
});
