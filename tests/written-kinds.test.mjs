// Follow written notes from the song into the editors, the band and SPL.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const head = createRequire(import.meta.url)('./headless.js').boot();
await head.ready;
const { S88: M, S88C: C, S88App: A, S88Chords: H, S88Phrase: P, S88GenreSlider: slider } = window;
const run = async (id, args = {}) => assert((await C.run(id, args)).ok, id + ' ' + C.whyNot(id, args));
const at = { p: 0, i: 0 };
const target = slider.makeTarget({ M, band: M.band }, 'JAZZ');
for (const [tones, steps] of [
  [[0, 4, 7, 10, 13], [0, 1, 4, 5, 7, 8, 11]],
  [[0, 1, 6], [0, 1, 5, 7, 10]],
]) {
  const q = tones.join(' '), scale = steps.join(' ');
  await run('song.scale', { value: scale });
  await run('chord.kind', { ...at, q });
  const s = M.song, ch = s.progs[0].chords[0];
  assert.equal(ch.q, q);
  assert.deepEqual(A.playState.chordMidis(ch), tones.map(n => 60 + s.key + n));
  assert.deepEqual(steps.map((_, i) => A.playState.scaleMidi(i)), steps.map(n => 60 + s.key + n));
  assert(C.describe('song.modulate', { key: 3 }).tip.includes(window.S88Scale.name(scale).toLowerCase()));
  assert.equal(C.describe('song.scale', {}).text, scale);
  assert.equal(C.describe('chord.q', at).text, q);
  assert.equal(H.chordAt(H.place(ch, s), s).q, q);
  assert.equal(H.rootPc({ deg: 'II' }, s), (s.key + (steps.length === 7 ? 1 : 2)) % 12);
  assert.deepEqual(window.S88Bass.fromSequence([ch], s, 16)[0].tones, tones.map(t => (s.key + t) % 12));
  assert.deepEqual(window.S88Accompany.chords('C' + H.suffix(q)).bars[0][0].tones, tones);
  assert.deepEqual(steps.map((_, i) => P.stepBy(60, i, 0, scale) - 60), steps);
  assert.equal(P.stepBy(60, steps.length, 0, scale), 72);
  assert.deepEqual(A.sung.pitches({ ...s, scale: 'MAJOR' }, null, { to: 'scale', key: 0, scale }).filter(n => n >= 60 && n < 72), steps.map(n => 60 + n));
  await run('track.lock', { t: 1, to: 'own/' + scale });
  assert.deepEqual(M.song.tracks[1].lock.steps, steps.map(n => 100 * n));

  await run('design.genre.fromSong');
  const g = window.S88State.U.design.g, prog = g.progs[0], parts = A.designGenreParts;
  assert.equal(g.scale, scale);
  M.band.setOwnGenres([g]);
  try {
    const built = M.band.build(M.band.initSong(0), { genre: g.name, seed: 7 });
    assert.equal(built.scale, scale);
    assert(built.progs.some(p => p.chords.some(ch => ch.q === q)));
  } finally { M.band.setOwnGenres([]); }
  assert.equal(M.band.genreParts(g).progs[0].chords[0].q, q);
  assert.equal(M.band.progBars(prog, g.meter).q[0][0], q);
  assert.equal(parts.chordsOf(parts.chordsText(prog.chords, 4))[0].q, q);
  await run('design.genre.prog.chord', { ...at, q });
  const field = window.S88GenreSpl.FIELD('harmony.verse'), record = { cycles: [] }, line = [{ chord: 1, as: q, then: { chord: 2, as: q } }];
  assert.equal(field.ok(line), '');
  field.put(record, line);
  assert.deepEqual(field.read(record), line);
  const moved = slider.slide(s, target, { layers: { harmony: 40 } }).song;
  assert.equal(moved.progs[0].chords[0].q, tones.length === 3 ? q : '7');
  assert.equal(H.read(moved.prog.text, s).chords[0].q, moved.progs[0].chords[0].q);

  const r = await window.S88Spl.run(`use "cube-harmony"
use "motif-scale"
let ch = song.progs[0].chords[0]
say harmony_root({deg: "II"})
say scale(song.scale)
say chord_tones(ch.q)
say chord_at(place_of(ch)).q
say motif_ctx(0, song.scale, 0, chord_tones(ch.q), false, 16).steps`, A.splHost);
  assert(r.ok, r.error);
  assert.deepEqual(r.out, [String(s.key + (steps.length === 7 ? 1 : 2)), steps, tones, q, steps].map(x => Array.isArray(x) ? '[' + x.join(', ') + ']' : x));
}
await run('tuning.write', { text: '24 EDO', where: 'song' });
assert.deepEqual(A.playState.chordMidis(M.song.progs[0].chords[0]), [64, 66, 76]);
assert.equal(A.playState.scaleMidi(5) - A.playState.scaleMidi(0), 24);
console.log('Written chords and scales passed');
