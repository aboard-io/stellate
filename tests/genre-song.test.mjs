// GENRE DESIGN's audition and NEW GENRE FROM THIS SONG (docs/STELLATE88.md 49). HEAR plays the sketch in place of the
// song and gives the song back, deep-equal, with its undo and redo; MAKE THE SONG is the one that keeps it. A factory
// demo song read as a genre has a progression for each prog its arrangement plays, and the draft builds.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const clone = x => JSON.parse(JSON.stringify(x));
let n = 0;
const ok = what => { ++n; console.log('ok   ' + what); };

const { boot } = require('./ui/harness');
const H = boot(); await H.ready;
const A = global.window.S88App, C = global.window.S88C, U = global.window.S88State.U, M = global.window.S88, Doc = global.window.S88Doc, L = global.window.S88L;
const band = L.band();
const x = async (id, args) => { const r = await C.exec(id, args, { confirmed: true }); assert.notEqual(r, false, id + ' ' + JSON.stringify(args) + ': ' + C.whyNot(id, args)); return r; };
const settle = async () => { for (let i = 0; i < 4; ++i) { H.frames(1); await H.tick(2); } };

// ---- NEW GENRE FROM THIS SONG: two demo songs, a band's and a hand-made one
for (const file of ['band-bossa.json', 'trance-gate.json', 'river.json']) {
  const song = require('../ui/songs/' + file);
  Doc.load(clone(song)); U.design.g = null;
  await x('design.genre.fromSong', {});
  const g = U.design.g, P = band.genreParts(g);
  assert.ok(g && U.design.gdirty, file + ': a draft, unsaved');
  const used = new Set(), byId = new Map(song.scenes.map(s => [s.id, s]));
  for (const sec of song.sections) { const sc = byId.get(sec.scene); if (sc) used.add(sc.prog || song.prog); }
  assert.equal(P.progs.length, Math.min(16, [...used].filter(id => song.progs.some(p => p.id === id)).length), file + ': a progression for each prog played');
  assert.equal(g.bpm, song.bpm, file + ': its tempo'); assert.equal(g.key, song.key, file + ': its key');
  assert.ok((g.sections || []).length > 0 && g.sections.length <= 24, file + ': its sections');
  assert.ok(P.tunes.some(l => l.some(t => /[1-9a-i]/.test(t.text))), file + ': a theme with notes');
  assert.ok(P.beats.some(b => Object.keys(b.lanes).length), file + ': a drum bar');
  // what each section plays is a part it has
  for (const s of g.sections) { const sp = band.sectionParts(g, s, P); assert.ok(sp.prog < P.progs.length && sp.beat < P.beats.length && sp.tunes.every((k, c) => k < P.tunes[c].length)); }
  // the draft builds a song, and its form is the sections read
  band.setOwnGenres([g]);
  try {
    const built = band.build(band.initSong(0), { genre: g.name, seed: 7 });
    assert.ok(built && built.tracks.length >= 4 && built.band.form.length === g.sections.length, file + ': the sketch builds, a form section a section');
  } finally { band.setOwnGenres([]); }
  ok(file + ': ' + g.sections.length + ' sections, ' + P.progs.length + ' progressions, ' + P.tunes.map(l => l.length).join('/') + ' themes, ' + P.beats.length + ' drum bars');
}
// the bossa's bass, read back: the theme the band wrote from (its members known, its patterns against the chords)
{
  const song = require('../ui/songs/band-bossa.json');
  Doc.load(clone(song)); await x('design.genre.fromSong', {});
  const g = U.design.g;
  assert.deepEqual(g.sounds.slice(1), song.band.members.slice(1).map(t => 'PATCH:' + song.tracks[t].patch.name), 'its sounds, by preset');
  assert.equal(g.parent, song.band.genre, 'the genre it was made from, its parent');
  ok('a band song: its chairs by its members, its sounds by preset');
}
// an odd song: one track, no progs, no arrangement
{
  const s = clone(require('../ui/songs/init.json')); s.progs = []; s.sections = []; s.tracks = s.tracks.slice(0, 1);
  Doc.load(s); U.design.g = null;
  await x('design.genre.fromSong', {});
  assert.ok(U.design.g && band.genreParts(U.design.g).progs.length === 1, 'a song with nothing still makes a sketch');
  ok('an empty song: a blank sketch, no throw');
}

// ---- HEAR: the sketch played, the song given back
{
  Doc.load(clone(require('../ui/songs/river.json')));
  await x('song.init', {}); H.frames(1);
  C.exec('design.genre.open', { name: 'HOUSE' }); H.frames(1);
  // an edit of the song first, and one undone: the history and the redo list to keep
  await x('track.rename', { t: 0, value: 'MINE' }); await x('track.rename', { t: 0, value: 'MINE 2' }); Doc.undo();
  assert.ok(Doc.future.length > 0, 'a step to redo');
  const before = clone(M.song), hist = Doc.history.length, fut = Doc.future.length, track = U.track;
  await x('design.genre.hear', {}); await settle();
  assert.ok(A.designGenreHearing(), 'hearing');
  assert.notDeepEqual(clone(M.song), before, 'the sketch plays in place of the song');
  assert.equal(M.song.band.genre, U.design.g.name, 'the draft\'s song');
  await x('design.genre.hearStop', {}); await settle();
  assert.equal(A.designGenreHearing(), null, 'stopped');
  assert.deepEqual(clone(M.song), before, 'the song back, deep-equal');
  assert.deepEqual([Doc.history.length, Doc.future.length, U.track], [hist, fut, track], 'its history and redo as they were');
  // a section, looped; then STOP (the transport's) gives the song back too
  await x('design.genre.sec.fill', {});
  await x('design.genre.hear', { i: 1 }); await settle();
  const one = M.song.band.form;
  assert.ok(one.length === 1 && M.song.sections.length > 1, 'one section, played again and again: ' + one.length + ' / ' + M.song.sections.length);
  C.exec('transport.stop'); await settle();
  assert.deepEqual(clone(M.song), before, 'STOP: the song back');
  // HEAR, then an edit of what plays, then leaving the page: the song back, the edit gone with the sketch
  H.page('design'); C.exec('design.tool', { value: 0 }); H.frames(1);
  await x('design.genre.hear', {}); await settle();
  await x('song.bpm', { value: 99 });
  H.page('arrange'); await settle();
  assert.deepEqual(clone(M.song), before, 'another page: the song back');
  assert.equal(Doc.history.length, hist, 'and nothing of the sketch in its history');
  // MAKE THE SONG keeps it, one undo step
  await x('design.genre.make', {}); await settle();
  assert.equal(M.song.band.genre, U.design.g.name, 'MAKE THE SONG: the sketch is the song');
  assert.equal(A.designGenreHearing(), null, 'not an audition');
  assert.equal(Doc.history.length, hist + 1, 'one undo step');
  if (A.playing()) C.exec('transport.stop');
  ok('HEAR plays the sketch and gives the song back, deep-equal; MAKE THE SONG keeps it');
}
console.log(n + ' checks passed');
process.exit(0);
